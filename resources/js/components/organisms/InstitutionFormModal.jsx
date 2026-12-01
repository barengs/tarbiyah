import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { getUserProgramId } from '../../utils/access';
import {
    useCreateInstitutionMutation,
    useUpdateInstitutionMutation,
    useGetProgramsQuery,
    useGetEducationTypesQuery,
} from '../../store/slices/institutionApi';
import { useGetTeachersQuery } from '../../store/slices/teacherApi';
import Modal from '../ui/Modal';
import { toast } from 'react-toastify';
import { PenTool, Stamp, Image as ImageIcon, UserCheck, Trash2 } from 'lucide-react';

export const PROGRESSION_TYPES = {
    triwulan: {
        label: 'Triwulanan (Pesantren Salaf / Diniyah)',
        badgeLabel: 'Triwulanan (Pesantren)',
        badgeCls: 'bg-emerald-50 text-emerald-800 border-emerald-200',
        desc: 'Evaluasi hasil belajar per triwulan (Triwulan I s/d IV) dan penentuan kenaikan kelas pada akhir Triwulan IV.',
    },
    semester: {
        label: 'Semesteran (Formal - SMP/SMA/MTs/MA)',
        badgeLabel: 'Semesteran (Formal)',
        badgeCls: 'bg-blue-50 text-blue-700 border-blue-200',
        desc: 'Kenaikan kelas berlangsung setahun sekali / berbasis semester genap.',
    },
    leveling: {
        label: 'Leveling Dinamis (Tahfidz / Milestone Mingguan)',
        badgeLabel: 'Leveling Dinamis (Tahfidz)',
        badgeCls: 'bg-amber-50 text-amber-700 border-amber-200',
        desc: 'Santri dapat naik level sewaktu-waktu ketika target setoran/hafalan tercapai.',
    },
};

function ImageUploadField({
    label,
    accept = 'image/*',
    maxSizeMb = 2,
    preview,
    onSelectFile,
    onRemove,
    removeLabel = 'Hapus',
    hint,
    icon: Icon = ImageIcon,
    checkerboard = false,
}) {
    const handleChange = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) {
            toast.error(`File ${label.toLowerCase()} harus berupa gambar (PNG, JPG, SVG, WebP)`);
            return;
        }
        if (file.size > maxSizeMb * 1024 * 1024) {
            toast.error(`Ukuran ${label.toLowerCase()} maksimal ${maxSizeMb} MB`);
            return;
        }
        onSelectFile(file, URL.createObjectURL(file));
    };

    return (
        <div className="border border-slate-200 rounded-lg p-3 bg-slate-50/50 space-y-2">
            <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                    <Icon className="w-3.5 h-3.5 text-[#093c30]" />
                    {label}
                </label>
                {hint && <span className="text-[10px] text-slate-400">{hint}</span>}
            </div>
            <input
                type="file"
                accept={accept}
                onChange={handleChange}
                className="block w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100 cursor-pointer border border-slate-300 bg-white rounded-md p-1"
            />
            {preview && (
                <div className="flex items-center justify-between gap-3 pt-1">
                    <div
                        className={`p-2 rounded border border-slate-200 flex items-center justify-center ${
                            checkerboard
                                ? 'bg-[linear-gradient(45deg,#f8fafc_25%,transparent_25%,transparent_75%,#f8fafc_75%,#f8fafc),linear-gradient(45deg,#f8fafc_25%,#ffffff_25%,#ffffff_75%,#f8fafc_75%,#f8fafc)] bg-[length:12px_12px] bg-[position:0_0,6px_6px]'
                                : 'bg-white'
                        }`}
                    >
                        <img src={preview} alt={label} className="h-14 max-w-[160px] object-contain" />
                    </div>
                    <button
                        type="button"
                        onClick={onRemove}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded transition-colors cursor-pointer"
                    >
                        <Trash2 className="w-3.5 h-3.5" />
                        {removeLabel}
                    </button>
                </div>
            )}
        </div>
    );
}

export default function InstitutionFormModal({ open, editingItem = null, onClose, onSaved }) {
    const user = useSelector((state) => state.auth?.user);
    const userProgramId = getUserProgramId(user);

    const { data: programRes } = useGetProgramsQuery(undefined, { skip: !open });
    const programs = programRes?.data || [];

    const { data: educationTypesRes } = useGetEducationTypesQuery(undefined, { skip: !open });
    const educationTypes = educationTypesRes?.data || [];

    const { data: teachersRes } = useGetTeachersQuery({ all: true }, { skip: !open });
    const teachers = teachersRes?.data || [];

    const [createInstitution, { isLoading: isCreating }] = useCreateInstitutionMutation();
    const [updateInstitution, { isLoading: isUpdating }] = useUpdateInstitutionMutation();

    // Identitas & kontak
    const [name, setName] = useState('');
    const [shortName, setShortName] = useState('');
    const [programId, setProgramId] = useState('');
    const [educationTypeId, setEducationTypeId] = useState('');
    const [progressionType, setProgressionType] = useState('triwulan');
    const [status, setStatus] = useState('active');
    const [regNumber, setRegNumber] = useState('');
    const [phone, setPhone] = useState('');
    const [email, setEmail] = useState('');
    const [website, setWebsite] = useState('');
    const [address, setAddress] = useState('');
    const [description, setDescription] = useState('');

    // Kepala sekolah saat ini
    const [headmasterId, setHeadmasterId] = useState('');
    const [headmasterName, setHeadmasterName] = useState('');

    // Branding & dokumen pengesahan
    const [logoFile, setLogoFile] = useState(null);
    const [logoPreview, setLogoPreview] = useState(null);
    const [removeLogo, setRemoveLogo] = useState(false);

    const [letterheadFile, setLetterheadFile] = useState(null);
    const [letterheadPreview, setLetterheadPreview] = useState(null);
    const [removeLetterhead, setRemoveLetterhead] = useState(false);

    const [signatureFile, setSignatureFile] = useState(null);
    const [signaturePreview, setSignaturePreview] = useState(null);
    const [removeSignature, setRemoveSignature] = useState(false);

    const [stampFile, setStampFile] = useState(null);
    const [stampPreview, setStampPreview] = useState(null);
    const [removeStamp, setRemoveStamp] = useState(false);

    useEffect(() => {
        if (!open) return;
        if (editingItem) {
            setName(editingItem.name || '');
            setShortName(editingItem.short_name || '');
            setProgramId(editingItem.program_id ? String(editingItem.program_id) : '');
            setEducationTypeId(editingItem.education_type_id ? String(editingItem.education_type_id) : '');
            setProgressionType(editingItem.progression_type || 'triwulan');
            setStatus(editingItem.status || 'active');
            setRegNumber(editingItem.registration_number || '');
            setPhone(editingItem.phone || '');
            setEmail(editingItem.email || '');
            setWebsite(editingItem.website || '');
            setAddress(editingItem.address || '');
            setDescription(editingItem.description || '');
            setHeadmasterId(editingItem.headmaster_id ? String(editingItem.headmaster_id) : '');
            setHeadmasterName(editingItem.headmaster_name || editingItem.headmaster?.name || '');

            setLogoFile(null);
            setLogoPreview(editingItem.logo_url || (editingItem.logo ? `/storage/${editingItem.logo}` : null));
            setRemoveLogo(false);

            setLetterheadFile(null);
            setLetterheadPreview(editingItem.letterhead_url || (editingItem.letterhead ? `/storage/${editingItem.letterhead}` : null));
            setRemoveLetterhead(false);

            setSignatureFile(null);
            setSignaturePreview(
                editingItem.headmaster_signature_url ||
                    (editingItem.headmaster_signature ? `/storage/${editingItem.headmaster_signature}` : null)
            );
            setRemoveSignature(false);

            setStampFile(null);
            setStampPreview(editingItem.stamp_url || (editingItem.stamp ? `/storage/${editingItem.stamp}` : null));
            setRemoveStamp(false);
        } else {
            setName('');
            setShortName('');
            setProgramId(userProgramId ? String(userProgramId) : '');
            setEducationTypeId('');
            setProgressionType('triwulan');
            setStatus('active');
            setRegNumber('');
            setPhone('');
            setEmail('');
            setWebsite('');
            setAddress('');
            setDescription('');
            setHeadmasterId('');
            setHeadmasterName('');

            setLogoFile(null);
            setLogoPreview(null);
            setRemoveLogo(false);
            setLetterheadFile(null);
            setLetterheadPreview(null);
            setRemoveLetterhead(false);
            setSignatureFile(null);
            setSignaturePreview(null);
            setRemoveSignature(false);
            setStampFile(null);
            setStampPreview(null);
            setRemoveStamp(false);
        }
    }, [open, editingItem, userProgramId]);

    const handleTeacherSelect = (teacherIdValue) => {
        setHeadmasterId(teacherIdValue);
        if (!teacherIdValue) {
            return;
        }
        const selectedTeacher = teachers.find((t) => String(t.id) === String(teacherIdValue));
        if (selectedTeacher) {
            setHeadmasterName(selectedTeacher.name || '');
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const formData = new FormData();
        formData.append('name', name);
        formData.append('short_name', shortName);
        if (programId) formData.append('program_id', programId);
        if (educationTypeId) formData.append('education_type_id', educationTypeId);
        formData.append('progression_type', progressionType);
        formData.append('status', status);
        formData.append('registration_number', regNumber);
        formData.append('phone', phone);
        formData.append('email', email);
        formData.append('website', website);
        formData.append('address', address);
        formData.append('description', description);
        formData.append('headmaster_id', headmasterId || '');
        formData.append('headmaster_name', headmasterName || '');

        if (logoFile) formData.append('logo', logoFile);
        else if (removeLogo) formData.append('remove_logo', '1');

        if (letterheadFile) formData.append('letterhead', letterheadFile);
        else if (removeLetterhead) formData.append('remove_letterhead', '1');

        if (signatureFile) formData.append('headmaster_signature', signatureFile);
        else if (removeSignature) formData.append('remove_headmaster_signature', '1');

        if (stampFile) formData.append('stamp', stampFile);
        else if (removeStamp) formData.append('remove_stamp', '1');

        try {
            let res;
            if (editingItem) {
                res = await updateInstitution({ id: editingItem.id, body: formData }).unwrap();
                toast.success('Data institusi / jenjang pendidikan berhasil diperbarui');
            } else {
                res = await createInstitution(formData).unwrap();
                toast.success('Institusi / jenjang pendidikan berhasil ditambahkan');
            }
            onClose();
            if (onSaved) {
                onSaved(res?.data);
            }
        } catch (err) {
            toast.error(err?.data?.message || 'Gagal menyimpan data institusi');
        }
    };

    return (
        <Modal
            open={open}
            maxWidth="max-w-3xl"
            title={editingItem ? `Edit Lembaga: ${editingItem.name}` : 'Tambah Institusi / Jenjang Pendidikan Baru'}
            onClose={onClose}
        >
            <form onSubmit={handleSubmit} className="space-y-5 max-h-[78vh] overflow-y-auto pr-1">
                {/* Identitas Dasar */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                    <div className="md:col-span-2">
                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                            Nama Lembaga Pendidikan *
                        </label>
                        <input
                            type="text"
                            required
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Contoh: Madrasah Diniyah Ula"
                            className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                            Singkatan / Kode
                        </label>
                        <input
                            type="text"
                            value={shortName}
                            onChange={(e) => setShortName(e.target.value)}
                            placeholder="Ula / MDU"
                            className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none font-mono"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                            Status
                        </label>
                        <select
                            value={status}
                            onChange={(e) => setStatus(e.target.value)}
                            className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white font-medium"
                        >
                            <option value="active">Aktif</option>
                            <option value="inactive">Non-Aktif</option>
                        </select>
                    </div>
                </div>

                {/* Program, Kelompok, Model Kenaikan */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                            Program Pesantren (Tamjid)
                        </label>
                        {userProgramId ? (
                            <div className="mt-1 px-3 py-2 border border-slate-200 rounded-md text-sm bg-slate-50 text-slate-700 font-semibold">
                                {programs.find((p) => Number(p.id) === userProgramId)?.name || `Program #${userProgramId}`}
                            </div>
                        ) : (
                            <select
                                value={programId}
                                onChange={(e) => setProgramId(e.target.value)}
                                className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white font-medium"
                            >
                                <option value="">-- Pilih Program --</option>
                                {programs.map((p) => (
                                    <option key={p.id} value={p.id}>
                                        {p.name} ({p.code || 'PRG'})
                                    </option>
                                ))}
                            </select>
                        )}
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                            Kelompok Pendidikan
                        </label>
                        <select
                            value={educationTypeId}
                            onChange={(e) => setEducationTypeId(e.target.value)}
                            className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white font-medium"
                        >
                            <option value="">-- Umum / Tidak Spesifik --</option>
                            {educationTypes.map((et) => (
                                <option key={et.id} value={et.id}>
                                    {et.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                            Model Evaluasi &amp; Kenaikan *
                        </label>
                        <select
                            value={progressionType}
                            onChange={(e) => setProgressionType(e.target.value)}
                            className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white font-medium"
                        >
                            <option value="triwulan">Triwulanan (Pesantren Salaf / Diniyah)</option>
                            <option value="semester">Semesteran (Formal - SMP/SMA/MTs)</option>
                            <option value="leveling">Leveling Dinamis (Tahfidz / Milestone)</option>
                        </select>
                    </div>
                </div>

                {/* Kepala Sekolah Saat Ini */}
                <div className="p-3.5 rounded-lg border border-emerald-200 bg-emerald-50/40 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#093c30] uppercase tracking-wider">
                        <UserCheck className="w-4 h-4" />
                        Kepala Sekolah / Pimpinan Lembaga Saat Ini
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Pilih dari Master Guru &amp; Pendidik
                            </label>
                            <select
                                value={headmasterId}
                                onChange={(e) => handleTeacherSelect(e.target.value)}
                                className="block w-full px-3 py-2 border border-slate-300 rounded-md text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
                            >
                                <option value="">-- Tidak Ditautkan / Input Manual --</option>
                                {teachers.map((t) => (
                                    <option key={t.id} value={t.id}>
                                        {t.name} {t.nip ? `(${t.nip})` : ''}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Nama Kepala Sekolah (Tampilan Rapor / Surat)
                            </label>
                            <input
                                type="text"
                                value={headmasterName}
                                onChange={(e) => setHeadmasterName(e.target.value)}
                                placeholder="Contoh: KH. Ahmad Zaki, Lc."
                                className="block w-full px-3 py-2 border border-slate-300 rounded-md text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
                            />
                        </div>
                    </div>
                </div>

                {/* Registrasi & Kontak */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                            NPSN / NSM / Reg
                        </label>
                        <input
                            type="text"
                            value={regNumber}
                            onChange={(e) => setRegNumber(e.target.value)}
                            placeholder="MDU-01"
                            className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none font-mono"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                            No. Telepon / WA
                        </label>
                        <input
                            type="text"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="08xxxxxxxxxx"
                            className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                            Email Lembaga
                        </label>
                        <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="madrasah@pesantren.id"
                            className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                            Website / Portal
                        </label>
                        <input
                            type="text"
                            value={website}
                            onChange={(e) => setWebsite(e.target.value)}
                            placeholder="https://..."
                            className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                        />
                    </div>
                </div>

                {/* Alamat & Deskripsi */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                            Alamat Lembaga
                        </label>
                        <textarea
                            rows={2}
                            value={address}
                            onChange={(e) => setAddress(e.target.value)}
                            placeholder="Alamat lengkap lokasi madrasah/gedung..."
                            className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                            Deskripsi / Catatan Lembaga
                        </label>
                        <textarea
                            rows={2}
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="Profil singkat, fokus kurikulum, atau keterangan jenjang..."
                            className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                        />
                    </div>
                </div>

                {/* Logo, Kop Surat, Tanda Tangan & Stempel */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-200">
                    <ImageUploadField
                        label="Logo Resmi Lembaga"
                        hint="Maks 2 MB"
                        preview={logoPreview}
                        onSelectFile={(file, url) => {
                            setLogoFile(file);
                            setLogoPreview(url);
                            setRemoveLogo(false);
                        }}
                        onRemove={() => {
                            setLogoFile(null);
                            setLogoPreview(null);
                            setRemoveLogo(true);
                        }}
                        removeLabel="Hapus Logo"
                    />
                    <ImageUploadField
                        label="Kop Surat PDF (Rapor)"
                        hint="Maks 4 MB"
                        preview={letterheadPreview}
                        onSelectFile={(file, url) => {
                            setLetterheadFile(file);
                            setLetterheadPreview(url);
                            setRemoveLetterhead(false);
                        }}
                        onRemove={() => {
                            setLetterheadFile(null);
                            setLetterheadPreview(null);
                            setRemoveLetterhead(true);
                        }}
                        removeLabel="Hapus Kop"
                    />
                    <ImageUploadField
                        label="Tanda Tangan Kepala Sekolah"
                        hint="PNG transparan disarankan"
                        icon={PenTool}
                        checkerboard
                        preview={signaturePreview}
                        onSelectFile={(file, url) => {
                            setSignatureFile(file);
                            setSignaturePreview(url);
                            setRemoveSignature(false);
                        }}
                        onRemove={() => {
                            setSignatureFile(null);
                            setSignaturePreview(null);
                            setRemoveSignature(true);
                        }}
                        removeLabel="Hapus TTD"
                    />
                    <ImageUploadField
                        label="Stempel Resmi Lembaga"
                        hint="PNG transparan disarankan"
                        icon={Stamp}
                        checkerboard
                        preview={stampPreview}
                        onSelectFile={(file, url) => {
                            setStampFile(file);
                            setStampPreview(url);
                            setRemoveStamp(false);
                        }}
                        onRemove={() => {
                            setStampFile(null);
                            setStampPreview(null);
                            setRemoveStamp(true);
                        }}
                        removeLabel="Hapus Stempel"
                    />
                </div>

                <div className="pt-3 flex justify-end gap-3 border-t border-slate-200 sticky bottom-0 bg-white">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 text-sm font-medium text-slate-600 border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                    >
                        Batal
                    </button>
                    <button
                        type="submit"
                        disabled={isCreating || isUpdating}
                        className="px-5 py-2 text-sm font-semibold text-white bg-[#0b57d0] rounded-md hover:bg-[#0842a0] disabled:opacity-50 cursor-pointer shadow-xs"
                    >
                        {isCreating || isUpdating ? 'Menyimpan...' : 'Simpan Institusi'}
                    </button>
                </div>
            </form>
        </Modal>
    );
}
