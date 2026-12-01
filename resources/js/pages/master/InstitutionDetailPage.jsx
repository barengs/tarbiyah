import React, { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { hasPermission } from '../../utils/access';
import {
    useGetInstitutionQuery,
    useUpdateInstitutionMutation,
    useDeleteInstitutionMutation,
    useCreateEducationMutation,
    useDeleteEducationMutation,
} from '../../store/slices/institutionApi';
import FlatTabs from '../../components/atoms/FlatTabs';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import InstitutionFormModal, { PROGRESSION_TYPES } from '../../components/organisms/InstitutionFormModal';
import OrganizationChartView from '../../components/organisms/OrganizationChartView';
import {
    ArrowLeft,
    Building2,
    Edit2,
    Trash2,
    UserCheck,
    Phone,
    Mail,
    Globe,
    MapPin,
    Layers,
    GraduationCap,
    Users,
    BookOpen,
    Clock,
    DoorOpen,
    PenTool,
    Stamp,
    FileText,
    Plus,
    Tag,
    Network,
    ShieldCheck,
    ExternalLink,
    Upload,
    Image as ImageIcon,
    CheckCircle2,
    AlertCircle,
} from 'lucide-react';
import { toast } from 'react-toastify';

const CHECKERBOARD_CLS =
    'bg-[linear-gradient(45deg,#f1f5f9_25%,transparent_25%,transparent_75%,#f1f5f9_75%,#f1f5f9),linear-gradient(45deg,#f1f5f9_25%,#ffffff_25%,#ffffff_75%,#f1f5f9_75%,#f1f5f9)] bg-[length:14px_14px] bg-[position:0_0,7px_7px]';

function AssetPreviewBox({
    title,
    subtitle,
    icon: Icon,
    imageUrl,
    emptyText,
    checkerboard = false,
    wide = false,
    canEdit = false,
    isUploading = false,
    onUploadFile,
    onDeleteAsset,
}) {
    const inputId = `upload-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

    return (
        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3 flex flex-col justify-between">
            <div>
                <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                        <span className="p-2 rounded-md bg-emerald-50 text-[#093c30] border border-emerald-200">
                            <Icon className="w-4 h-4" />
                        </span>
                        <div>
                            <h4 className="text-sm font-bold text-slate-900">{title}</h4>
                            <p className="text-[11px] text-slate-500">{subtitle}</p>
                        </div>
                    </div>
                    {imageUrl ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3" /> Tersedia
                        </span>
                    ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            <AlertCircle className="w-3 h-3" /> Belum Diunggah
                        </span>
                    )}
                </div>

                <div
                    className={`rounded-lg border border-dashed border-slate-300 flex items-center justify-center p-4 ${
                        wide ? 'min-h-[120px]' : 'min-h-[140px]'
                    } ${checkerboard ? CHECKERBOARD_CLS : 'bg-slate-50'}`}
                >
                    {imageUrl ? (
                        <img
                            src={imageUrl}
                            alt={title}
                            className={`${wide ? 'max-h-24 w-full' : 'max-h-28 max-w-full'} object-contain`}
                        />
                    ) : (
                        <div className="text-center text-slate-400 space-y-1">
                            <Icon className="w-7 h-7 mx-auto text-slate-300" />
                            <p className="text-xs font-medium">{emptyText}</p>
                        </div>
                    )}
                </div>
            </div>

            {canEdit && (
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <label
                        htmlFor={inputId}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-[#0b57d0] hover:bg-[#0842a0] text-white transition-colors cursor-pointer ${
                            isUploading ? 'opacity-60 pointer-events-none' : ''
                        }`}
                    >
                        <Upload className="w-3.5 h-3.5" />
                        {isUploading ? 'Mengunggah...' : imageUrl ? 'Ganti Gambar' : 'Unggah Gambar'}
                    </label>
                    <input
                        id={inputId}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (file && onUploadFile) {
                                onUploadFile(file);
                            }
                        }}
                    />

                    {imageUrl && onDeleteAsset && (
                        <button
                            type="button"
                            disabled={isUploading}
                            onClick={onDeleteAsset}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors cursor-pointer disabled:opacity-50"
                        >
                            <Trash2 className="w-3.5 h-3.5" />
                            Hapus
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}

export default function InstitutionDetailPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const user = useSelector((state) => state.auth?.user);

    const canUpdate = hasPermission(user, 'jenjang.update');
    const canDelete = hasPermission(user, 'jenjang.delete');
    const canCreate = hasPermission(user, 'jenjang.create');

    const { data: detailRes, isLoading, error, refetch } = useGetInstitutionQuery(id);
    const institution = detailRes?.data;

    const [updateInstitution] = useUpdateInstitutionMutation();
    const [deleteInstitution, { isLoading: isDeleting }] = useDeleteInstitutionMutation();
    const [createEducation, { isLoading: isCreatingLevel }] = useCreateEducationMutation();
    const [deleteEducation] = useDeleteEducationMutation();

    const [activeTab, setActiveTab] = useState('profil');
    const [editModalOpen, setEditModalOpen] = useState(false);
    const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
    const [uploadingField, setUploadingField] = useState(null);

    // Quick add Tingkat / Jenjang
    const [newLevelName, setNewLevelName] = useState('');
    const [newLevelOrder, setNewLevelOrder] = useState(1);

    const handleDirectAssetUpload = async (field, file, maxMb = 2) => {
        if (!file.type.startsWith('image/')) {
            toast.error('File harus berupa gambar (PNG, JPG, WebP, SVG)');
            return;
        }
        if (file.size > maxMb * 1024 * 1024) {
            toast.error(`Ukuran file maksimal ${maxMb} MB`);
            return;
        }
        const formData = new FormData();
        formData.append(field, file);
        setUploadingField(field);
        try {
            await updateInstitution({ id: institution.id, body: formData }).unwrap();
            toast.success('Berkas resmi lembaga berhasil disimpan');
            refetch();
        } catch (err) {
            toast.error(err?.data?.message || 'Gagal mengunggah gambar');
        } finally {
            setUploadingField(null);
        }
    };

    const handleDirectAssetRemove = async (field, removeFlag) => {
        const formData = new FormData();
        formData.append(removeFlag, '1');
        setUploadingField(field);
        try {
            await updateInstitution({ id: institution.id, body: formData }).unwrap();
            toast.success('Berkas resmi lembaga berhasil dihapus');
            refetch();
        } catch (err) {
            toast.error(err?.data?.message || 'Gagal menghapus gambar');
        } finally {
            setUploadingField(null);
        }
    };

    const handleDeleteInstitution = async () => {
        try {
            await deleteInstitution(institution.id).unwrap();
            toast.success('Institusi pendidikan berhasil dihapus');
            navigate('/kurikulum/jenjang');
        } catch (err) {
            toast.error(err?.data?.message || 'Gagal menghapus institusi');
        }
    };

    const handleAddLevel = async (e) => {
        e.preventDefault();
        if (!newLevelName.trim()) return;
        try {
            await createEducation({
                educational_institution_id: institution.id,
                name: newLevelName.trim(),
                level: parseInt(newLevelOrder, 10) || 1,
            }).unwrap();
            setNewLevelName('');
            setNewLevelOrder((institution?.educations?.length || 0) + 2);
            toast.success('Tingkat / jenjang berhasil ditambahkan');
            refetch();
        } catch (err) {
            toast.error(err?.data?.message || 'Gagal menambahkan tingkat');
        }
    };

    if (isLoading) {
        return (
            <div className="space-y-6 animate-pulse max-w-7xl">
                <div className="h-8 w-64 bg-slate-200 rounded" />
                <div className="h-52 bg-slate-200 rounded-xl" />
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    {Array.from({ length: 6 }).map((_, idx) => (
                        <div key={idx} className="h-20 bg-slate-200 rounded-lg" />
                    ))}
                </div>
                <div className="h-80 bg-slate-200 rounded-xl" />
            </div>
        );
    }

    if (error || !institution) {
        return (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center max-w-2xl mx-auto mt-8">
                <Building2 className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <h3 className="text-base font-bold text-slate-800 mb-1">Data Jenjang Pendidikan Tidak Ditemukan</h3>
                <p className="text-xs text-slate-500 mb-5">
                    {error?.data?.message || 'Data lembaga tidak tersedia atau Anda tidak memiliki akses.'}
                </p>
                <Link
                    to="/kurikulum/jenjang"
                    className="inline-flex items-center gap-2 px-4 py-2 bg-[#0b57d0] text-white rounded-md text-xs font-semibold hover:bg-[#0842a0] transition-colors"
                >
                    <ArrowLeft className="w-4 h-4" /> Kembali ke Jenjang Pendidikan
                </Link>
            </div>
        );
    }

    const progressionInfo = PROGRESSION_TYPES[institution.progression_type] || PROGRESSION_TYPES.triwulan;
    const educations = institution.educations || [];
    const classes = institution.classes || [];
    const classGroups = institution.class_groups || [];
    const classrooms = institution.classrooms || [];
    const studies = institution.studies || [];
    const lessonHours = institution.lesson_hours || [];
    const organizationStructures = institution.organization_structures || [];
    const [selectedOrgId, setSelectedOrgId] = useState(null);
    const activeOrgStructure =
        organizationStructures.find((s) => Number(s.id) === Number(selectedOrgId)) ||
        organizationStructures.find((s) => s.is_active) ||
        organizationStructures[0] ||
        null;

    const headmaster = institution.headmaster || null;
    const headmasterDisplayName = headmaster?.name || institution.headmaster_name || null;

    const tabs = [
        { id: 'profil', label: 'Profil, Kepala Sekolah & Pengesahan', icon: ShieldCheck },
        { id: 'struktur', label: 'Struktur Organisasi', icon: Network, count: activeOrgStructure?.members?.length || 0 },
        { id: 'tingkat', label: 'Tingkat & Kelas', icon: Layers, count: educations.length + classes.length },
        { id: 'rombel', label: 'Rombel Berjalan', icon: GraduationCap, count: classGroups.length },
        { id: 'akademik', label: 'Mapel, Jam & Ruang', icon: BookOpen, count: studies.length + classrooms.length },
    ];

    const statCards = [
        { label: 'Tingkat / Jenjang', value: educations.length, icon: Layers, cls: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
        { label: 'Tingkat Kelas', value: classes.length, icon: FileText, cls: 'text-indigo-700 bg-indigo-50 border-indigo-200' },
        { label: 'Rombongan Belajar', value: classGroups.length, icon: GraduationCap, cls: 'text-blue-700 bg-blue-50 border-blue-200' },
        { label: 'Santri Aktif', value: institution.active_students_count ?? 0, icon: Users, cls: 'text-teal-700 bg-teal-50 border-teal-200' },
        { label: 'Mata Pelajaran', value: studies.length, icon: BookOpen, cls: 'text-amber-700 bg-amber-50 border-amber-200' },
        { label: 'Ruang Kelas', value: classrooms.length, icon: DoorOpen, cls: 'text-slate-700 bg-slate-100 border-slate-200' },
    ];

    return (
        <div className="space-y-5 max-w-7xl">
            {/* TOP BAR & BREADCRUMB */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-200">
                <div className="flex items-center gap-3">
                    <button
                        type="button"
                        onClick={() => navigate('/kurikulum/jenjang')}
                        className="p-2 rounded-md border border-slate-300 text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                        title="Kembali ke daftar Jenjang Pendidikan"
                    >
                        <ArrowLeft className="w-4 h-4" />
                    </button>
                    <div>
                        <div className="flex items-center gap-2 text-xs text-slate-500 mb-0.5">
                            <Link to="/kurikulum/jenjang" className="hover:text-[#093c30] transition-colors">
                                Jenjang Pendidikan
                            </Link>
                            <span>/</span>
                            <span className="text-slate-700 font-semibold">Detail Institusi &amp; Pengesahan</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-xl font-bold text-slate-900 tracking-tight">{institution.name}</h1>
                            {institution.short_name && (
                                <span className="px-2 py-0.5 rounded text-xs font-mono font-bold bg-slate-100 text-slate-700 border border-slate-200">
                                    {institution.short_name}
                                </span>
                            )}
                            <span
                                className={`text-xs px-2 py-0.5 rounded font-semibold border ${
                                    institution.status === 'active'
                                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                        : 'bg-slate-100 text-slate-600 border-slate-200'
                                }`}
                            >
                                {institution.status === 'active' ? 'Aktif' : 'Non-Aktif'}
                            </span>
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                    {canUpdate && (
                        <button
                            type="button"
                            onClick={() => setEditModalOpen(true)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#0b57d0] text-xs font-semibold text-white hover:bg-[#0842a0] transition-colors shadow-2xs cursor-pointer"
                        >
                            <Edit2 className="w-3.5 h-3.5 text-blue-200" />
                            Edit Lembaga, Kepsek &amp; TTD/Stempel
                        </button>
                    )}
                    {canDelete && (
                        <button
                            type="button"
                            onClick={() => setDeleteConfirmOpen(true)}
                            className="p-2 rounded-md border border-rose-200 text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Hapus Lembaga"
                        >
                            <Trash2 className="w-4 h-4" />
                        </button>
                    )}
                </div>
            </div>

            {/* KARTU HERO IDENTITAS & KEPALA SEKOLAH SAAT INI */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-5 sm:p-6">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* Identitas Lembaga */}
                    <div className="lg:col-span-7 flex flex-col sm:flex-row gap-5 items-start">
                        <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center p-2 shrink-0">
                            {institution.logo_url ? (
                                <img
                                    src={institution.logo_url}
                                    alt={institution.name}
                                    className="w-full h-full object-contain"
                                />
                            ) : (
                                <div className="text-center text-[#093c30]">
                                    <Building2 className="w-10 h-10 mx-auto text-emerald-700/60" />
                                    <span className="text-[10px] font-bold uppercase tracking-wider block mt-1">
                                        {institution.short_name || 'Lembaga'}
                                    </span>
                                </div>
                            )}
                        </div>

                        <div className="flex-1 min-w-0 space-y-3">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                    <Tag className="w-3 h-3" />
                                    {institution.program?.name || 'Program Umum'}
                                </span>
                                {institution.education_type?.name && (
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                                        {institution.education_type.name}
                                    </span>
                                )}
                                <span className={`inline-flex items-center px-2.5 py-0.5 rounded text-xs font-semibold border ${progressionInfo.badgeCls}`}>
                                    {progressionInfo.badgeLabel}
                                </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs">
                                <div>
                                    <span className="text-slate-400 block">No. Registrasi / NPSN / NSM</span>
                                    <span className="font-mono font-bold text-slate-800">
                                        {institution.registration_number || '-'}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-slate-400 block">Telepon / WhatsApp</span>
                                    <span className="font-medium text-slate-800 flex items-center gap-1">
                                        <Phone className="w-3 h-3 text-slate-400" />
                                        {institution.phone || '-'}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-slate-400 block">Email Resmi</span>
                                    <span className="font-medium text-slate-800 flex items-center gap-1 truncate">
                                        <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                                        {institution.email || '-'}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-slate-400 block">Website / Portal</span>
                                    <span className="font-medium text-slate-800 flex items-center gap-1 truncate">
                                        <Globe className="w-3 h-3 text-slate-400 shrink-0" />
                                        {institution.website || '-'}
                                    </span>
                                </div>
                            </div>

                            <div className="text-xs pt-1">
                                <span className="text-slate-400 block mb-0.5">Alamat Lengkap</span>
                                <p className="text-slate-700 flex items-start gap-1.5">
                                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                                    <span>{institution.address || 'Alamat belum dilengkapi'}</span>
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Kepala Sekolah Saat Ini Card */}
                    <div className="lg:col-span-5 rounded-xl border border-emerald-200 bg-gradient-to-br from-emerald-50/70 to-white p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#093c30] flex items-center gap-1.5">
                                <UserCheck className="w-4 h-4" />
                                Kepala Sekolah Saat Ini
                            </span>
                            {canUpdate && (
                                <button
                                    type="button"
                                    onClick={() => setEditModalOpen(true)}
                                    className="text-[11px] font-semibold text-[#0b57d0] hover:underline cursor-pointer"
                                >
                                    Ubah Pimpinan
                                </button>
                            )}
                        </div>

                        <div className="flex items-center gap-3.5">
                            {headmaster?.photo_url ? (
                                <img
                                    src={headmaster.photo_url}
                                    alt={headmasterDisplayName || 'Kepala Sekolah'}
                                    className="w-14 h-14 rounded-lg object-cover border border-emerald-200 bg-white shrink-0"
                                />
                            ) : (
                                <div className="w-14 h-14 rounded-lg bg-[#093c30] text-white flex items-center justify-center shrink-0 font-bold text-lg">
                                    {headmasterDisplayName ? headmasterDisplayName.charAt(0).toUpperCase() : '?'}
                                </div>
                            )}

                            <div className="min-w-0 flex-1">
                                <h3 className="text-sm font-bold text-slate-900 truncate">
                                    {headmasterDisplayName || 'Belum Ditetapkan'}
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    {headmaster?.nip ? `NIP / NIY: ${headmaster.nip}` : headmaster ? 'Terhubung dengan Master Guru' : 'Isi melalui tombol Edit Lembaga'}
                                </p>
                                {headmaster?.id && (
                                    <Link
                                        to={`/guru/${headmaster.id}`}
                                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0b57d0] hover:underline mt-1"
                                    >
                                        Lihat Profil Guru <ExternalLink className="w-3 h-3" />
                                    </Link>
                                )}
                            </div>
                        </div>

                        {/* Status Kelengkapan TTD & Stempel */}
                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-emerald-100 text-[11px]">
                            <div className="px-2.5 py-1.5 rounded bg-white border border-slate-200 flex items-center justify-between">
                                <span className="text-slate-600 flex items-center gap-1">
                                    <PenTool className="w-3 h-3 text-slate-400" /> TTD Kepsek
                                </span>
                                {institution.headmaster_signature_url ? (
                                    <span className="font-bold text-emerald-700">Siap</span>
                                ) : (
                                    <span className="font-semibold text-amber-600">Kosong</span>
                                )}
                            </div>
                            <div className="px-2.5 py-1.5 rounded bg-white border border-slate-200 flex items-center justify-between">
                                <span className="text-slate-600 flex items-center gap-1">
                                    <Stamp className="w-3 h-3 text-slate-400" /> Stempel
                                </span>
                                {institution.stamp_url ? (
                                    <span className="font-bold text-emerald-700">Siap</span>
                                ) : (
                                    <span className="font-semibold text-amber-600">Kosong</span>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* RINGKASAN STATISTIK */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {statCards.map((st) => {
                    const Icon = st.icon;
                    return (
                        <div key={st.label} className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-2xs flex items-center gap-3">
                            <span className={`p-2 rounded-lg border shrink-0 ${st.cls}`}>
                                <Icon className="w-4 h-4" />
                            </span>
                            <div className="min-w-0">
                                <div className="text-lg font-extrabold text-slate-900 leading-tight">{st.value}</div>
                                <div className="text-[11px] font-medium text-slate-500 truncate">{st.label}</div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* NAVIGASI TAB */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
                <FlatTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} className="bg-slate-50/70 px-2 pt-1" />

                <div className="p-5 sm:p-6">
                    {/* TAB 1: PROFIL, KEPALA SEKOLAH, TANDA TANGAN & STEMPEL */}
                    {activeTab === 'profil' && (
                        <div className="space-y-6">
                            {/* Deskripsi & Mekanisme Evaluasi */}
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                                <div className="border border-slate-200 rounded-lg p-4 bg-slate-50/60 space-y-1.5">
                                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                                        Model Evaluasi &amp; Kenaikan Kelas
                                    </h4>
                                    <p className="text-sm font-bold text-slate-900">{progressionInfo.label}</p>
                                    <p className="text-xs text-slate-600 leading-relaxed">{progressionInfo.desc}</p>
                                </div>
                                <div className="border border-slate-200 rounded-lg p-4 bg-slate-50/60 space-y-1.5">
                                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                                        Deskripsi / Keterangan Jenjang
                                    </h4>
                                    <p className="text-xs text-slate-700 leading-relaxed">
                                        {institution.description || 'Belum ada keterangan tambahan untuk jenjang pendidikan ini.'}
                                    </p>
                                </div>
                            </div>

                            {/* Galeri Aset Resmi: Tanda Tangan, Stempel, Logo, Kop Surat */}
                            <div>
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                                    <div>
                                        <h3 className="text-sm font-bold text-slate-900">
                                            Dokumen Pengesahan (Tanda Tangan &amp; Stempel) serta Branding Lembaga
                                        </h3>
                                        <p className="text-xs text-slate-500">
                                            Unggah gambar PNG transparan untuk tanda tangan kepala sekolah dan stempel resmi lembaga agar siap dicetak pada rapor/surat.
                                        </p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <AssetPreviewBox
                                        title="Tanda Tangan Kepala Sekolah"
                                        subtitle={`Penandatangan: ${headmasterDisplayName || 'Belum ditetapkan'}`}
                                        icon={PenTool}
                                        imageUrl={institution.headmaster_signature_url}
                                        emptyText="Belum ada berkas tanda tangan kepala sekolah"
                                        checkerboard
                                        canEdit={canUpdate}
                                        isUploading={uploadingField === 'headmaster_signature'}
                                        onUploadFile={(file) => handleDirectAssetUpload('headmaster_signature', file, 2)}
                                        onDeleteAsset={() =>
                                            handleDirectAssetRemove('headmaster_signature', 'remove_headmaster_signature')
                                        }
                                    />

                                    <AssetPreviewBox
                                        title="Stempel Resmi Lembaga"
                                        subtitle="Cap resmi madrasah/lembaga untuk validasi rapor & surat"
                                        icon={Stamp}
                                        imageUrl={institution.stamp_url}
                                        emptyText="Belum ada berkas stempel resmi lembaga"
                                        checkerboard
                                        canEdit={canUpdate}
                                        isUploading={uploadingField === 'stamp'}
                                        onUploadFile={(file) => handleDirectAssetUpload('stamp', file, 2)}
                                        onDeleteAsset={() => handleDirectAssetRemove('stamp', 'remove_stamp')}
                                    />

                                    <AssetPreviewBox
                                        title="Logo Resmi Lembaga"
                                        subtitle="Ikon identitas jenjang pada header aplikasi & dokumen"
                                        icon={ImageIcon}
                                        imageUrl={institution.logo_url}
                                        emptyText="Belum ada logo lembaga"
                                        canEdit={canUpdate}
                                        isUploading={uploadingField === 'logo'}
                                        onUploadFile={(file) => handleDirectAssetUpload('logo', file, 2)}
                                        onDeleteAsset={() => handleDirectAssetRemove('logo', 'remove_logo')}
                                    />

                                    <AssetPreviewBox
                                        title="Kop Surat Resmi (PDF / Rapor)"
                                        subtitle="Header cetak rapor dan dokumen resmi lembaga"
                                        icon={FileText}
                                        imageUrl={institution.letterhead_url}
                                        emptyText="Belum ada kop surat lembaga"
                                        wide
                                        canEdit={canUpdate}
                                        isUploading={uploadingField === 'letterhead'}
                                        onUploadFile={(file) => handleDirectAssetUpload('letterhead', file, 4)}
                                        onDeleteAsset={() => handleDirectAssetRemove('letterhead', 'remove_letterhead')}
                                    />
                                </div>
                            </div>

                            {/* Pratinjau Simulasi Blok Pengesahan Dokumen */}
                            <div className="border border-slate-200 rounded-lg p-5 bg-slate-50/40">
                                <div className="flex items-center justify-between mb-3">
                                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                                        Pratinjau Simulasi Blok Pengesahan (Tanda Tangan + Stempel)
                                    </h4>
                                    <span className="text-[11px] text-slate-400">Simulasi tampilan pada rapor/surat</span>
                                </div>

                                <div className="bg-white border border-slate-200 rounded-md p-6 flex justify-center sm:justify-end">
                                    <div className="w-64 text-center space-y-1">
                                        <p className="text-xs text-slate-600">Mengesahkan,</p>
                                        <p className="text-xs font-bold text-slate-800">
                                            Kepala {institution.name}
                                        </p>

                                        <div className="relative h-24 my-2 flex items-center justify-center">
                                            {institution.stamp_url && (
                                                <img
                                                    src={institution.stamp_url}
                                                    alt="Simulasi Stempel"
                                                    className="h-20 w-20 object-contain opacity-80 -ml-10 select-none pointer-events-none"
                                                />
                                            )}
                                            {institution.headmaster_signature_url && (
                                                <img
                                                    src={institution.headmaster_signature_url}
                                                    alt="Simulasi Tanda Tangan"
                                                    className={`h-16 max-w-[160px] object-contain ${
                                                        institution.stamp_url ? '-ml-8 z-10' : ''
                                                    }`}
                                                />
                                            )}
                                            {!institution.stamp_url && !institution.headmaster_signature_url && (
                                                <span className="text-[11px] text-slate-300 italic">
                                                    (Ruang Tanda Tangan &amp; Stempel)
                                                </span>
                                            )}
                                        </div>

                                        <p className="text-xs font-bold text-slate-900 underline decoration-slate-400 underline-offset-4">
                                            {headmasterDisplayName || '( ......................................... )'}
                                        </p>
                                        {headmaster?.nip && (
                                            <p className="text-[11px] font-mono text-slate-500">NIP. {headmaster.nip}</p>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* TAB: STRUKTUR ORGANISASI */}
                    {activeTab === 'struktur' && (
                        <div className="space-y-4">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div>
                                    <h3 className="text-sm font-bold text-slate-900">
                                        Struktur Organisasi {institution.name}
                                    </h3>
                                    <p className="text-xs text-slate-500">
                                        Susunan jabatan dan koordinasi fungsi kegiatan sekolah yang terdaftar pada fitur Struktur Organisasi.
                                    </p>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    {organizationStructures.length > 1 && (
                                        <select
                                            value={activeOrgStructure?.id || ''}
                                            onChange={(e) => setSelectedOrgId(e.target.value)}
                                            className="px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded bg-white text-slate-800"
                                        >
                                            {organizationStructures.map((s) => (
                                                <option key={s.id} value={s.id}>
                                                    {s.name} {s.is_active ? '(Aktif)' : '(Arsip)'}
                                                </option>
                                            ))}
                                        </select>
                                    )}
                                    <Link
                                        to="/kurikulum/struktur-organisasi"
                                        className="px-3 py-1.5 text-xs font-bold bg-[#0b57d0] hover:bg-blue-700 text-white rounded flex items-center gap-1.5"
                                    >
                                        <Network className="w-3.5 h-3.5" />
                                        Kelola Struktur Organisasi
                                    </Link>
                                </div>
                            </div>

                            {organizationStructures.length === 0 ? (
                                <div className="py-10 text-center border border-dashed border-slate-300 rounded-md bg-slate-50/50 space-y-2">
                                    <Network className="w-9 h-9 text-slate-300 mx-auto" />
                                    <p className="text-xs font-semibold text-slate-700">
                                        Belum ada struktur organisasi untuk jenjang ini.
                                    </p>
                                    <Link
                                        to="/kurikulum/struktur-organisasi"
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#093c30] text-white rounded text-xs font-semibold hover:bg-emerald-900"
                                    >
                                        <Plus className="w-3.5 h-3.5" />
                                        Buat di Struktur Organisasi
                                    </Link>
                                </div>
                            ) : (
                                <OrganizationChartView structure={activeOrgStructure} />
                            )}
                        </div>
                    )}

                    {/* TAB 2: TINGKAT & KELAS */}
                    {activeTab === 'tingkat' && (
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            {/* Daftar Tingkat / Level */}
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <h3 className="text-sm font-bold text-slate-900">
                                        Tingkat / Jenjang ({educations.length})
                                    </h3>
                                </div>

                                {(canCreate || canUpdate) && (
                                    <form onSubmit={handleAddLevel} className="flex gap-2">
                                        <input
                                            type="text"
                                            required
                                            placeholder={
                                                institution.progression_type === 'leveling'
                                                    ? 'Contoh: Juz 30'
                                                    : 'Contoh: I Ula / Kelas 7'
                                            }
                                            value={newLevelName}
                                            onChange={(e) => setNewLevelName(e.target.value)}
                                            className="flex-1 px-3 py-1.5 border border-slate-300 rounded-md text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                                        />
                                        <input
                                            type="number"
                                            min="1"
                                            required
                                            value={newLevelOrder}
                                            onChange={(e) => setNewLevelOrder(e.target.value)}
                                            className="w-16 px-2.5 py-1.5 border border-slate-300 rounded-md text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                                            title="Urutan level"
                                        />
                                        <button
                                            type="submit"
                                            disabled={isCreatingLevel}
                                            className="px-3 py-1.5 bg-[#0b57d0] text-white rounded-md text-xs font-semibold hover:bg-[#0842a0] flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                        >
                                            <Plus className="w-3.5 h-3.5" /> Tambah
                                        </button>
                                    </form>
                                )}

                                <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                                    {educations.length === 0 ? (
                                        <div className="p-6 text-center text-xs text-slate-400">
                                            Belum ada tingkat / jenjang terdaftar
                                        </div>
                                    ) : (
                                        educations.map((ed) => (
                                            <div key={ed.id} className="p-3 flex items-center justify-between text-xs">
                                                <div className="flex items-center gap-3">
                                                    <span className="w-6 h-6 rounded bg-emerald-50 text-[#093c30] border border-emerald-200 font-bold flex items-center justify-center">
                                                        {ed.level}
                                                    </span>
                                                    <span className="font-semibold text-slate-800">{ed.name}</span>
                                                </div>
                                                {canUpdate && (
                                                    <button
                                                        type="button"
                                                        onClick={async () => {
                                                            try {
                                                                await deleteEducation(ed.id).unwrap();
                                                                toast.success('Tingkat dihapus');
                                                                refetch();
                                                            } catch (err) {
                                                                toast.error(err?.data?.message || 'Gagal menghapus tingkat');
                                                            }
                                                        }}
                                                        className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                                                        title="Hapus Tingkat"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                )}
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>

                            {/* Daftar Tingkat Kelas (EducationClass) */}
                            <div className="space-y-3">
                                <h3 className="text-sm font-bold text-slate-900">
                                    Tingkat Kelas Terhubung ({classes.length})
                                </h3>
                                <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                                    {classes.length === 0 ? (
                                        <div className="p-6 text-center text-xs text-slate-400">
                                            Belum ada tingkat kelas yang terhubung
                                        </div>
                                    ) : (
                                        classes.map((cls) => (
                                            <div key={cls.id} className="p-3 flex items-center justify-between text-xs">
                                                <div>
                                                    <div className="font-bold text-slate-800">
                                                        {cls.name}{' '}
                                                        {cls.code && (
                                                            <span className="font-mono text-slate-400 font-normal">
                                                                ({cls.code})
                                                            </span>
                                                        )}
                                                    </div>
                                                    {cls.education?.name && (
                                                        <span className="text-[11px] text-slate-500">
                                                            Tingkat: {cls.education.name}
                                                        </span>
                                                    )}
                                                </div>
                                                <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-semibold">
                                                    {cls.class_groups_count ?? 0} Rombel
                                                </span>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* TAB 3: DAFTAR ROMBEL BERJALAN */}
                    {activeTab === 'rombel' && (
                        <div className="space-y-3">
                            <div className="flex items-center justify-between">
                                <h3 className="text-sm font-bold text-slate-900">
                                    Daftar Rombongan Belajar ({classGroups.length})
                                </h3>
                                <Link
                                    to="/kurikulum/rombel"
                                    className="text-xs font-semibold text-[#0b57d0] hover:underline flex items-center gap-1"
                                >
                                    Kelola Rombel <ExternalLink className="w-3.5 h-3.5" />
                                </Link>
                            </div>

                            {classGroups.length === 0 ? (
                                <div className="p-8 text-center border border-slate-200 rounded-lg text-xs text-slate-400">
                                    Belum ada rombongan belajar terdaftar pada jenjang ini.
                                </div>
                            ) : (
                                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                                    <table className="w-full text-xs">
                                        <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                                            <tr>
                                                <th className="px-4 py-2.5 text-left font-bold">Nama Rombel</th>
                                                <th className="px-4 py-2.5 text-left font-bold">Tingkat / Kelas</th>
                                                <th className="px-4 py-2.5 text-left font-bold">Tahun Ajaran</th>
                                                <th className="px-4 py-2.5 text-left font-bold">Wali Kelas</th>
                                                <th className="px-4 py-2.5 text-left font-bold">Ruang</th>
                                                <th className="px-4 py-2.5 text-center font-bold">Santri / Kapasitas</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {classGroups.map((cg) => (
                                                <tr key={cg.id} className="hover:bg-slate-50/70">
                                                    <td className="px-4 py-2.5 font-bold">
                                                        <Link
                                                            to={`/kurikulum/rombel/${cg.id}`}
                                                            className="text-[#0b57d0] hover:underline"
                                                        >
                                                            {cg.name}
                                                        </Link>
                                                        {cg.code && (
                                                            <span className="block text-[10px] font-mono text-slate-400 font-normal">
                                                                {cg.code}
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-2.5 text-slate-700">
                                                        {cg.education_class?.name || cg.education?.name || '-'}
                                                    </td>
                                                    <td className="px-4 py-2.5 text-slate-600 font-mono">
                                                        {cg.academic_year?.year || cg.academic_year?.name || '-'}
                                                    </td>
                                                    <td className="px-4 py-2.5 text-slate-700">
                                                        {cg.homeroom_teacher?.name || (
                                                            <span className="text-slate-400 italic">Belum diatur</span>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-2.5 text-slate-600">
                                                        {cg.classroom?.name || '-'}
                                                    </td>
                                                    <td className="px-4 py-2.5 text-center font-semibold text-slate-800">
                                                        {cg.active_students_count ?? 0} / {cg.capacity ?? '-'}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    )}

                    {/* TAB 4: MATA PELAJARAN, JAM KBM & RUANG KELAS */}
                    {activeTab === 'akademik' && (
                        <div className="space-y-6">
                            {/* Mata Pelajaran */}
                            <div className="space-y-2.5">
                                <h3 className="text-sm font-bold text-slate-900">
                                    Mata Pelajaran ({studies.length})
                                </h3>
                                {studies.length === 0 ? (
                                    <div className="p-6 text-center border border-slate-200 rounded-lg text-xs text-slate-400">
                                        Belum ada mata pelajaran terhubung dengan jenjang ini.
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                                        {studies.map((st) => (
                                            <div
                                                key={st.id}
                                                className="border border-slate-200 rounded-lg p-3 flex items-center justify-between gap-2 bg-slate-50/40"
                                            >
                                                <div className="min-w-0">
                                                    <div className="font-bold text-xs text-slate-800 truncate">{st.name}</div>
                                                    <div className="text-[11px] font-mono text-slate-400">
                                                        {st.code || '-'} &bull; KKM: {st.kkm ?? '-'}
                                                    </div>
                                                </div>
                                                <span
                                                    className={`px-2 py-0.5 rounded text-[10px] font-semibold border shrink-0 ${
                                                        st.is_active
                                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                            : 'bg-slate-100 text-slate-500 border-slate-200'
                                                    }`}
                                                >
                                                    {st.is_active ? 'Aktif' : 'Non-Aktif'}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                {/* Jam Pelajaran */}
                                <div className="space-y-2.5">
                                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                                        <Clock className="w-4 h-4 text-[#093c30]" />
                                        Slot Jam Pelajaran ({lessonHours.length})
                                    </h3>
                                    <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                                        {lessonHours.length === 0 ? (
                                            <div className="p-6 text-center text-xs text-slate-400">
                                                Belum ada pengaturan jam pelajaran khusus lembaga ini.
                                            </div>
                                        ) : (
                                            lessonHours.map((lh) => (
                                                <div key={lh.id} className="p-3 flex items-center justify-between text-xs">
                                                    <div className="flex items-center gap-2.5">
                                                        <span className="w-6 h-6 rounded bg-slate-100 text-slate-700 font-bold flex items-center justify-center">
                                                            {lh.order}
                                                        </span>
                                                        <span className="font-semibold text-slate-800">{lh.name}</span>
                                                    </div>
                                                    <span className="font-mono text-slate-600">
                                                        {String(lh.start_time || '').slice(0, 5)} - {String(lh.end_time || '').slice(0, 5)}
                                                    </span>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>

                                {/* Ruang Kelas */}
                                <div className="space-y-2.5">
                                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                                        <DoorOpen className="w-4 h-4 text-[#093c30]" />
                                        Ruang Kelas Fisik ({classrooms.length})
                                    </h3>
                                    <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                                        {classrooms.length === 0 ? (
                                            <div className="p-6 text-center text-xs text-slate-400">
                                                Belum ada ruang kelas fisik terdaftar pada lembaga ini.
                                            </div>
                                        ) : (
                                            classrooms.map((cr) => (
                                                <div key={cr.id} className="p-3 flex items-center justify-between text-xs">
                                                    <div>
                                                        <div className="font-semibold text-slate-800">
                                                            {cr.name}{' '}
                                                            {cr.code && (
                                                                <span className="font-mono text-slate-400 font-normal">
                                                                    ({cr.code})
                                                                </span>
                                                            )}
                                                        </div>
                                                        {cr.location && (
                                                            <span className="text-[11px] text-slate-500">{cr.location}</span>
                                                        )}
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        {cr.capacity && (
                                                            <span className="text-slate-500">Kapasitas {cr.capacity}</span>
                                                        )}
                                                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                                                            {cr.class_groups_count ?? 0} Rombel
                                                        </span>
                                                    </div>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Modal Edit Institusi Lengkap (termasuk Kepsek, TTD & Stempel) */}
            <InstitutionFormModal
                open={editModalOpen}
                editingItem={institution}
                onClose={() => setEditModalOpen(false)}
                onSaved={() => refetch()}
            />

            {/* Konfirmasi Hapus */}
            <ConfirmDialog
                open={deleteConfirmOpen}
                title="Hapus Institusi Pendidikan"
                message={`Yakin ingin menghapus ${institution.name}? Data tingkat kelas terkait juga dapat terpengaruh.`}
                onConfirm={handleDeleteInstitution}
                onCancel={() => setDeleteConfirmOpen(false)}
                isLoading={isDeleting}
            />
        </div>
    );
}
