/**
 * Helper terpadu untuk memuat dan menggambar aset pengesahan & branding
 * tiap Jenjang Pendidikan (Kop Surat, Tanda Tangan Kepala Sekolah, Stempel)
 * pada keluaran PDF berbasis jsPDF.
 */

const imageDataCache = new Map();

/**
 * Normalisasi URL/path aset publik agar aman dimuat oleh browser.
 */
export function resolveInstitutionAssetUrl(urlOrPath) {
    if (!urlOrPath || typeof urlOrPath !== 'string') return null;
    const trimmed = urlOrPath.trim();
    if (!trimmed) return null;

    if (
        trimmed.startsWith('data:') ||
        trimmed.startsWith('blob:') ||
        trimmed.startsWith('http://') ||
        trimmed.startsWith('https://') ||
        trimmed.startsWith('/')
    ) {
        return trimmed;
    }

    return `/storage/${trimmed.replace(/^\/+/, '')}`;
}

/**
 * Ekstrak objek educational_institution dari group atau objek institusi langsung.
 */
export function extractInstitutionFromGroup(groupOrInstitution) {
    if (!groupOrInstitution) return null;
    if (groupOrInstitution.educational_institution) {
        return groupOrInstitution.educational_institution;
    }
    if (groupOrInstitution.educationalInstitution) {
        return groupOrInstitution.educationalInstitution;
    }
    if (
        groupOrInstitution.letterhead_url !== undefined ||
        groupOrInstitution.headmaster_signature_url !== undefined ||
        groupOrInstitution.stamp_url !== undefined ||
        groupOrInstitution.letterhead !== undefined
    ) {
        return groupOrInstitution;
    }
    return null;
}

/**
 * Memuat gambar dari URL menjadi PNG Data URL beserta dimensi naturalnya.
 * Menggunakan canvas agar mendukung PNG transparan, WebP, JPEG, dan opsi opacity.
 */
export async function loadImageAsPngData(urlOrPath, { opacity = 1 } = {}) {
    const resolvedUrl = resolveInstitutionAssetUrl(urlOrPath);
    if (!resolvedUrl) return null;

    const cacheKey = `${resolvedUrl}|${opacity}`;
    if (imageDataCache.has(cacheKey)) {
        return imageDataCache.get(cacheKey);
    }

    const promise = (async () => {
        try {
            if (resolvedUrl.startsWith('data:') && opacity === 1) {
                return await new Promise((resolve) => {
                    const img = new window.Image();
                    img.onload = () =>
                        resolve({
                            dataUrl: resolvedUrl,
                            width: img.naturalWidth || img.width || 1,
                            height: img.naturalHeight || img.height || 1,
                        });
                    img.onerror = () => resolve(null);
                    img.src = resolvedUrl;
                });
            }

            const response = await fetch(resolvedUrl, { credentials: 'same-origin' });
            if (!response.ok) return null;
            const blob = await response.blob();
            const objectUrl = URL.createObjectURL(blob);

            return await new Promise((resolve) => {
                const img = new window.Image();
                img.onload = () => {
                    try {
                        const width = img.naturalWidth || img.width || 1;
                        const height = img.naturalHeight || img.height || 1;
                        const canvas = document.createElement('canvas');
                        canvas.width = width;
                        canvas.height = height;
                        const ctx = canvas.getContext('2d');
                        if (!ctx) {
                            resolve(null);
                            return;
                        }
                        if (opacity < 1) {
                            ctx.globalAlpha = opacity;
                        }
                        ctx.drawImage(img, 0, 0);
                        resolve({
                            dataUrl: canvas.toDataURL('image/png'),
                            width,
                            height,
                        });
                    } catch {
                        resolve(null);
                    } finally {
                        URL.revokeObjectURL(objectUrl);
                    }
                };
                img.onerror = () => {
                    URL.revokeObjectURL(objectUrl);
                    resolve(null);
                };
                img.src = objectUrl;
            });
        } catch {
            return null;
        }
    })();

    const result = await promise;
    // Hanya cache jika berhasil, agar kegagalan sementara bisa dicoba ulang
    if (result) {
        imageDataCache.set(cacheKey, result);
    }
    return result;
}

/**
 * Memuat semua aset gambar (kop surat, tanda tangan kepala sekolah, stempel)
 * untuk satu atau banyak rombel/institusi secara paralel sebelum rendering jsPDF.
 */
export async function preloadInstitutionAssets(groupsOrGroup) {
    const items = Array.isArray(groupsOrGroup) ? groupsOrGroup : [groupsOrGroup];
    const institutionsMap = new Map();

    items.forEach((item) => {
        const inst = extractInstitutionFromGroup(item);
        if (!inst) return;
        const key = inst.id ?? inst.code ?? inst.name ?? inst;
        if (!institutionsMap.has(key)) {
            institutionsMap.set(key, inst);
        }
    });

    const loadedMap = new Map();

    await Promise.all(
        Array.from(institutionsMap.entries()).map(async ([key, inst]) => {
            const letterheadUrl = inst.letterhead_url || (inst.letterhead ? `/storage/${inst.letterhead}` : null);
            const signatureUrl =
                inst.headmaster_signature_url ||
                (inst.headmaster_signature ? `/storage/${inst.headmaster_signature}` : null);
            const stampUrl = inst.stamp_url || (inst.stamp ? `/storage/${inst.stamp}` : null);

            const [letterhead, signature, stamp] = await Promise.all([
                loadImageAsPngData(letterheadUrl),
                loadImageAsPngData(signatureUrl),
                loadImageAsPngData(stampUrl, { opacity: 0.85 }),
            ]);

            loadedMap.set(key, {
                institution: inst,
                letterhead,
                signature,
                stamp,
            });
        })
    );

    return {
        getForGroup(groupOrInstitution) {
            const inst = extractInstitutionFromGroup(groupOrInstitution);
            if (!inst) return null;
            const key = inst.id ?? inst.code ?? inst.name ?? inst;
            return loadedMap.get(key) || { institution: inst, letterhead: null, signature: null, stamp: null };
        },
    };
}

/**
 * Hitung dimensi proporsional agar gambar muat di dalam kotak (maxWidth x maxHeight).
 */
export function fitImageDimensions(naturalWidth, naturalHeight, maxWidth, maxHeight) {
    const safeW = naturalWidth > 0 ? naturalWidth : 1;
    const safeH = naturalHeight > 0 ? naturalHeight : 1;
    const ratio = Math.min(maxWidth / safeW, maxHeight / safeH);
    return {
        width: safeW * ratio,
        height: safeH * ratio,
    };
}

/**
 * Menggambar Kop Surat dari pengaturan Jenjang Pendidikan (jika tersedia),
 * atau fallback ke kop surat teks resmi dengan identitas jenjang/pesantren.
 * Mengembalikan koordinat Y berikutnya setelah kop surat.
 */
export function drawInstitutionKop(
    doc,
    pageWidth,
    {
        group = null,
        institution = null,
        assetStore = null,
        startY = 20,
        marginX = 36,
        maxHeight = 68,
    } = {}
) {
    const inst = institution || extractInstitutionFromGroup(group);
    const assets = assetStore?.getForGroup(group || inst);
    const letterheadImg = assets?.letterhead;

    if (letterheadImg?.dataUrl) {
        const maxW = pageWidth - marginX * 2;
        const { width, height } = fitImageDimensions(
            letterheadImg.width,
            letterheadImg.height,
            maxW,
            maxHeight
        );
        const drawX = (pageWidth - width) / 2;
        doc.addImage(letterheadImg.dataUrl, 'PNG', drawX, startY, width, height);
        return startY + height + 8;
    }

    // Fallback teks jika jenjang belum mengunggah gambar kop surat
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(9, 60, 48); // Emerald #093c30
    doc.text('PONDOK PESANTREN MIFTAHUL ULUM PANYEPPEN', pageWidth / 2, startY + 4, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(30, 41, 59);
    const subTitle = inst?.name
        ? inst.name.toUpperCase()
        : "BAGIAN PENDIDIKAN DAN PENGAJARAN (TARBIYAH WA TA'LIM)";
    doc.text(subTitle, pageWidth / 2, startY + 18, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    const contactLine =
        inst?.address ||
        'Jl. Raya Panyeppen, Potoan Daya, Palengaan, Pamekasan, Jawa Timur 69362 | Website: panyeppen.id';
    doc.text(contactLine, pageWidth / 2, startY + 30, { align: 'center' });

    const lineY = startY + 38;
    doc.setDrawColor(9, 60, 48);
    doc.setLineWidth(1.8);
    doc.line(marginX, lineY, pageWidth - marginX, lineY);

    doc.setDrawColor(148, 163, 184);
    doc.setLineWidth(0.6);
    doc.line(marginX, lineY + 3, pageWidth - marginX, lineY + 3);

    return lineY + 12;
}

/**
 * Menggambar area Tanda Tangan + Stempel Resmi Lembaga (semi-tumpang tindih seperti pratinjau UI).
 * Mengembalikan Y bawah setelah blok nama/NIP.
 */
export function drawSignatureAndStampOverlay(
    doc,
    {
        centerX,
        areaTopY,
        areaHeight = 46,
        signatureImg = null,
        stampImg = null,
        personName = '',
        personNip = '',
        fallbackName = '( ........................................... )',
        fontSize = 8.5,
        nipFontSize = 7.5,
    }
) {
    // 1. Stempel lembaga digambar terlebih dahulu (sedikit di kiri tengah agar natural bertumpuk dengan TTD)
    if (stampImg?.dataUrl) {
        const { width: stampW, height: stampH } = fitImageDimensions(
            stampImg.width,
            stampImg.height,
            areaHeight + 6,
            areaHeight + 6
        );
        const stampX = centerX - stampW * 0.85;
        const stampY = areaTopY + (areaHeight - stampH) / 2;
        doc.addImage(stampImg.dataUrl, 'PNG', stampX, stampY, stampW, stampH);
    }

    // 2. Tanda tangan kepala sekolah digambar di atas stempel pada posisi tengah
    if (signatureImg?.dataUrl) {
        const { width: sigW, height: sigH } = fitImageDimensions(
            signatureImg.width,
            signatureImg.height,
            105,
            areaHeight
        );
        const sigX = centerX - sigW / 2;
        const sigY = areaTopY + (areaHeight - sigH) / 2;
        doc.addImage(signatureImg.dataUrl, 'PNG', sigX, sigY, sigW, sigH);
    }

    const nameY = areaTopY + areaHeight + 8;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(fontSize);
    doc.setTextColor(15, 23, 42);
    doc.text(personName || fallbackName, centerX, nameY, { align: 'center' });

    if (personNip) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(nipFontSize);
        doc.setTextColor(100, 116, 139);
        doc.text(`NIP. ${personNip}`, centerX, nameY + 10, { align: 'center' });
        return nameY + 18;
    }

    return nameY + 8;
}
