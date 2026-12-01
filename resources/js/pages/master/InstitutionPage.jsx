import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { getUserProgramId, hasPermission } from '../../utils/access';
import {
    useGetInstitutionsQuery,
    useDeleteInstitutionMutation,
    useImportInstitutionsMutation,
    useGetEducationsQuery,
    useCreateEducationMutation,
    useDeleteEducationMutation,
    useGetProgramsQuery,
    useSyncProgramsFromSmptMutation,
} from '../../store/slices/institutionApi';
import DataTable from '../../components/ui/DataTable';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import InstitutionFormModal from '../../components/organisms/InstitutionFormModal';
import {
    Plus,
    Edit2,
    Trash2,
    Eye,
    Layers,
    Building2,
    Upload,
    Download,
    FileSpreadsheet,
    FileDown,
    Tag,
    RefreshCw,
    X,
    UserCheck,
    FileSignature,
    Stamp,
    ExternalLink,
} from 'lucide-react';
import { toast } from 'react-toastify';

const PROGRESSION_TYPES = {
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

export default function InstitutionPage() {
    const navigate = useNavigate();
    const user = useSelector((state) => state.auth?.user);
    const userProgramId = getUserProgramId(user);
    const canCreateInst = hasPermission(user, 'jenjang.create');
    const [activeTab, setActiveTab] = useState('institutions'); // 'institutions' | 'programs'

    // ================== INSTITUSI & JENJANG ==================
    const { data: response, isLoading } = useGetInstitutionsQuery();
    const institutions = response?.data || [];

    const { data: programRes, isFetching: isFetchingPrograms } = useGetProgramsQuery();
    const programs = programRes?.data || [];
    const [syncProgramsFromSmpt, { isLoading: isSyncingPrograms }] = useSyncProgramsFromSmptMutation();

    const [deleteInstitution, { isLoading: isDeleting }] = useDeleteInstitutionMutation();
    const [importInstitutions, { isLoading: isImporting }] = useImportInstitutionsMutation();

    const [modalOpen, setModalOpen] = useState(false);
    const [importModalOpen, setImportModalOpen] = useState(false);
    const [importFile, setImportFile] = useState(null);
    const [isExporting, setIsExporting] = useState(false);

    const [editingItem, setEditingItem] = useState(null);
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [selectedInstForDetail, setSelectedInstForDetail] = useState(null);

    // Jenjang management modal state
    const [selectedInstForLevels, setSelectedInstForLevels] = useState(null);
    const [newLevelName, setNewLevelName] = useState('');
    const [newLevelOrder, setNewLevelOrder] = useState(1);
    const { data: educationsRes } = useGetEducationsQuery(selectedInstForLevels?.id, {
        skip: !selectedInstForLevels,
    });
    const educations = educationsRes?.data || [];
    const [createEducation] = useCreateEducationMutation();
    const [deleteEducation] = useDeleteEducationMutation();

    // ================== PROGRAM PESANTREN (Tamjid) HANDLER ==================
    const handleSyncPrograms = async () => {
        try {
            const res = await syncProgramsFromSmpt().unwrap();
            toast.success(res?.message || 'Program pesantren berhasil disinkronkan dari Tamjid');
        } catch (err) {
            toast.error(err?.data?.message || 'Gagal menyinkronkan program pesantren dari Tamjid');
        }
    };

    const openCreateModal = () => {
        setEditingItem(null);
        setModalOpen(true);
    };

    const openEditModal = (item) => {
        setEditingItem(item);
        setModalOpen(true);
    };

    const handleDelete = async () => {
        if (!deleteTarget) return;
        try {
            await deleteInstitution(deleteTarget.id).unwrap();
            toast.success('Institusi berhasil dihapus');
            if (selectedInstForDetail?.id === deleteTarget.id) {
                setSelectedInstForDetail(null);
            }
            setDeleteTarget(null);
        } catch (err) {
            toast.error(err.data?.message || 'Gagal menghapus institusi');
        }
    };

    const handleExport = async () => {
        setIsExporting(true);
        try {
            const token = localStorage.getItem('token');
            const res = await fetch('/api/master/institutions/export', {
                headers: {
                    Authorization: `Bearer ${token}`,
                    Accept: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                },
            });
            if (!res.ok) throw new Error('Gagal mengekspor data institusi');
            const blob = await res.blob();
            const downloadUrl = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = downloadUrl;
            a.download = `Master_Institusi_Pendidikan_${new Date().toISOString().slice(0, 10)}.xlsx`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(downloadUrl);
            toast.success('Data institusi & jenjang berhasil diekspor');
        } catch (e) {
            toast.error(e.message || 'Gagal mengekspor data');
        } finally {
            setIsExporting(false);
        }
    };

    const handleDownloadTemplate = async () => {
        try {
            const token = localStorage.getItem('token');
            const res = await fetch('/api/master/institutions/template', {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!res.ok) throw new Error('Gagal mengunduh template');
            const blob = await res.blob();
            const downloadUrl = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = downloadUrl;
            a.download = 'Template_Import_Institusi_Pendidikan.xlsx';
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(downloadUrl);
        } catch (e) {
            toast.error(e.message || 'Gagal mengunduh template');
        }
    };

    const handleImportSubmit = async (e) => {
        e.preventDefault();
        if (!importFile) {
            toast.error('Pilih file Excel terlebih dahulu');
            return;
        }

        const formData = new FormData();
        formData.append('file', importFile);

        try {
            const res = await importInstitutions(formData).unwrap();
            toast.success(res.message || 'Import data institusi berhasil');
            setImportModalOpen(false);
            setImportFile(null);
        } catch (err) {
            toast.error(err?.data?.message || 'Gagal mengimpor data institusi');
        }
    };

    const handleAddEducation = async (e) => {
        e.preventDefault();
        if (!newLevelName) return;
        try {
            await createEducation({
                educational_institution_id: selectedInstForLevels.id,
                name: newLevelName,
                level: parseInt(newLevelOrder, 10),
            }).unwrap();
            setNewLevelName('');
            setNewLevelOrder(educations.length + 2);
            toast.success('Jenjang berhasil ditambahkan');
        } catch (err) {
            toast.error(err.data?.message || 'Gagal menambah jenjang');
        }
    };

    const institutionColumns = [
        {
            key: 'name',
            label: 'Nama Lembaga',
            render: (row) => {
                const logoSrc = row.logo_url || (row.logo ? `/storage/${row.logo}` : null);
                return (
                    <div className="flex items-center gap-3">
                        {logoSrc ? (
                            <img
                                src={logoSrc}
                                alt={row.short_name || row.name}
                                className="w-9 h-9 rounded-md object-contain border border-slate-200 bg-white p-0.5 shrink-0"
                            />
                        ) : (
                            <div className="w-9 h-9 rounded-md bg-emerald-50 text-[#093c30] border border-emerald-200 flex items-center justify-center shrink-0 font-bold text-xs uppercase">
                                {row.short_name ? row.short_name.substring(0, 2) : <Building2 className="w-4 h-4" />}
                            </div>
                        )}
                        <div className="min-w-0">
                            <Link
                                to={`/kurikulum/jenjang/${row.id}`}
                                onClick={(e) => e.stopPropagation()}
                                className="font-semibold text-slate-900 hover:text-[#0b57d0] transition-colors truncate block"
                            >
                                {row.name}
                            </Link>
                            <div className="text-xs text-slate-400 font-mono mt-0.5">
                                NPSN/NSM: {row.registration_number || '-'}
                                {(row.headmaster?.name || row.headmaster_name) && (
                                    <span className="font-sans text-slate-500 ml-2">
                                        &bull; Kepsek: {row.headmaster?.name || row.headmaster_name}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>
                );
            },
        },
        {
            key: 'short_name',
            label: 'Singkatan',
            render: (row) => <span className="font-medium text-slate-700">{row.short_name || '-'}</span>,
        },
        {
            key: 'program',
            label: 'Program Pesantren',
            render: (row) => (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                    <Tag className="w-3 h-3 text-emerald-600" />
                    {row.program?.name || '-'}
                </span>
            ),
        },
        {
            key: 'progression_type',
            label: 'Model Kenaikan',
            render: (row) => {
                const conf = PROGRESSION_TYPES[row.progression_type] || PROGRESSION_TYPES.triwulan;
                return (
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold border ${conf.badgeCls}`}>
                        {conf.badgeLabel}
                    </span>
                );
            },
        },
        {
            key: 'educations',
            label: 'Tingkat / Jenjang',
            render: (row) => (
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        setSelectedInstForLevels(row);
                        setNewLevelOrder((row.educations?.length || 0) + 1);
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 transition-colors cursor-pointer"
                >
                    <Layers className="w-3.5 h-3.5" />
                    {row.educations?.length || 0} Tingkat
                </button>
            ),
        },
        {
            key: 'actions',
            label: 'Aksi',
            render: (row) => (
                <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                    <button
                        onClick={() => navigate(`/kurikulum/jenjang/${row.id}`)}
                        title="Lihat Detail Lembaga"
                        className="p-1.5 rounded-md text-slate-400 hover:text-[#0b57d0] hover:bg-blue-50 transition-colors cursor-pointer"
                    >
                        <Eye className="w-4 h-4" />
                    </button>
                    <button
                        onClick={() => openEditModal(row)}
                        title="Edit Lembaga"
                        className="p-1.5 rounded-md text-slate-400 hover:text-emerald-600 hover:bg-slate-100 transition-colors cursor-pointer"
                    >
                        <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                        onClick={() => setDeleteTarget(row)}
                        title="Hapus Lembaga"
                        className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-slate-100 transition-colors cursor-pointer"
                    >
                        <Trash2 className="w-4 h-4" />
                    </button>
                </div>
            ),
        },
    ];

    const programColumns = [
        {
            key: 'name',
            label: 'Program Pesantren (Tamjid)',
            render: (row) => (
                <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-md bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 border border-emerald-200 font-bold text-xs">
                        {row.code || 'PRG'}
                    </span>
                    <div>
                        <span className="font-bold text-slate-900 text-sm block">{row.name}</span>
                        {row.description && (
                            <span className="text-xs text-slate-400 block line-clamp-1">{row.description}</span>
                        )}
                    </div>
                </div>
            ),
        },
        {
            key: 'code',
            label: 'Kode',
            render: (row) => <span className="font-mono text-xs font-semibold text-slate-700">{row.code || '-'}</span>,
        },
        {
            key: 'usage',
            label: 'Institusi Terhubung',
            render: (row) => (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <Building2 className="w-3.5 h-3.5" />
                    {row.institutions_count ?? 0} Lembaga
                </span>
            ),
        },
    ];

    return (
        <div className="space-y-6 max-w-7xl">
            {/* Header & Subtitle */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-200">
                <div>
                    <h2 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
                        <Building2 className="w-6 h-6 text-[#093c30]" />
                        Institusi &amp; Program Pesantren
                    </h2>
                    <p className="text-sm text-slate-500 mt-1">
                        Kelola lembaga pendidikan formal &amp; kepesantrenan, tingkat/jenjang, relasi program pesantren (Tamjid), dan mekanisme kenaikan kelas.
                    </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                    {activeTab === 'institutions' ? (
                        <>
                            <button
                                onClick={handleExport}
                                disabled={isExporting}
                                className="px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer disabled:opacity-50"
                                title="Ekspor seluruh institusi ke Excel"
                            >
                                <Download className="w-4 h-4 text-emerald-600" />
                                {isExporting ? 'Mengekspor...' : 'Ekspor Excel'}
                            </button>
                            {canCreateInst && (
                            <>
                            <button
                                onClick={() => setImportModalOpen(true)}
                                className="px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer"
                                title="Impor institusi dari Excel"
                            >
                                <Upload className="w-4 h-4 text-blue-600" /> Impor Excel
                            </button>
                            <button
                                onClick={openCreateModal}
                                className="inline-flex items-center gap-2 px-4 py-2 bg-[#0b57d0] text-white rounded-md text-xs font-semibold hover:bg-[#0842a0] shadow-xs transition-colors cursor-pointer"
                            >
                                <Plus className="w-4 h-4" />
                                Tambah Lembaga
                            </button>
                            </>
                            )}
                        </>
                    ) : !userProgramId ? (
                        <button
                            onClick={handleSyncPrograms}
                            disabled={isSyncingPrograms}
                            className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-700 text-white rounded-md text-xs font-semibold hover:bg-emerald-800 shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                        >
                            <RefreshCw className={`w-4 h-4 ${isSyncingPrograms ? 'animate-spin' : ''}`} />
                            {isSyncingPrograms ? 'Menyinkronkan...' : 'Sinkronkan Program Tamjid'}
                        </button>
                    ) : null}
                </div>
            </div>

            {/* Sub-tab navigation */}
            <div className="flex items-center gap-2 border-b border-slate-200">
                <button
                    onClick={() => setActiveTab('institutions')}
                    className={`px-4 py-2 text-xs font-bold border-b-2 transition-all cursor-pointer flex items-center gap-2 ${
                        activeTab === 'institutions'
                            ? 'border-[#093c30] text-[#093c30]'
                            : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                >
                    <Building2 className="w-4 h-4" />
                    Institusi &amp; Jenjang ({institutions.length})
                </button>
                <button
                    onClick={() => setActiveTab('programs')}
                    className={`px-4 py-2 text-xs font-bold border-b-2 transition-all cursor-pointer flex items-center gap-2 ${
                        activeTab === 'programs'
                            ? 'border-[#093c30] text-[#093c30]'
                            : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                >
                    <Tag className="w-4 h-4" />
                    Program Pesantren ({programs.length})
                </button>
            </div>

            {/* TAB CONTENT 1: INSTITUSI PENDIDIKAN */}
            {activeTab === 'institutions' && (
                <>
                    <DataTable
                        columns={institutionColumns}
                        data={institutions}
                        isLoading={isLoading}
                        searchPlaceholder="Cari nama atau singkatan institusi..."
                        onRowClick={(row) => setSelectedInstForDetail(row)}
                    />

                    {/* Preview Detail Panel jika ada institusi yang diklik */}
                    {selectedInstForDetail && (
                        <div className="border border-slate-200 bg-white rounded-lg p-5 shadow-xs space-y-4">
                            <div className="flex items-start justify-between">
                                <div className="flex items-center gap-3">
                                    {selectedInstForDetail.logo ? (
                                        <img
                                            src={`/storage/${selectedInstForDetail.logo}`}
                                            alt={selectedInstForDetail.name}
                                            className="w-12 h-12 object-contain rounded-md border border-slate-200 p-1"
                                        />
                                    ) : (
                                        <div className="w-12 h-12 rounded-md bg-emerald-50 text-[#093c30] border border-emerald-200 flex items-center justify-center font-bold text-sm">
                                            {selectedInstForDetail.short_name || <Building2 className="w-6 h-6" />}
                                        </div>
                                    )}
                                    <div>
                                        <h3 className="text-base font-bold text-slate-900">{selectedInstForDetail.name}</h3>
                                        <p className="text-xs text-slate-500">
                                            {selectedInstForDetail.short_name} • {selectedInstForDetail.program?.name || 'Program Umum'} • Model Kenaikan:{' '}
                                            <span className="font-semibold text-slate-700">
                                                {PROGRESSION_TYPES[selectedInstForDetail.progression_type]?.badgeLabel}
                                            </span>
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Link
                                        to={`/kurikulum/jenjang/${selectedInstForDetail.id}`}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0b57d0] hover:bg-[#0842a0] text-white text-xs font-semibold transition-colors shadow-2xs"
                                    >
                                        Buka Detail Lengkap <ExternalLink className="w-3.5 h-3.5" />
                                    </Link>
                                    <button
                                        onClick={() => setSelectedInstForDetail(null)}
                                        className="p-1 text-slate-400 hover:text-slate-600 rounded cursor-pointer"
                                    >
                                        <X className="w-5 h-5" />
                                    </button>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-slate-100 text-xs">
                                <div>
                                    <span className="text-slate-400 block font-medium">Kepala Sekolah Saat Ini</span>
                                    <span className="text-slate-800 font-semibold mt-0.5 flex items-center gap-1.5">
                                        <UserCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                                        {selectedInstForDetail.headmaster?.name || selectedInstForDetail.headmaster_name || '-'}
                                    </span>
                                    <div className="flex items-center gap-2 mt-1 text-[10px]">
                                        <span className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border ${selectedInstForDetail.headmaster_signature_url ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-50 text-slate-400 border-slate-200'}`}>
                                            <FileSignature className="w-2.5 h-2.5" /> TTD
                                        </span>
                                        <span className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border ${selectedInstForDetail.stamp_url ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-50 text-slate-400 border-slate-200'}`}>
                                            <Stamp className="w-2.5 h-2.5" /> Stempel
                                        </span>
                                    </div>
                                </div>
                                <div>
                                    <span className="text-slate-400 block font-medium">No. Registrasi / NPSN / NSM</span>
                                    <span className="text-slate-800 font-mono font-bold mt-0.5 block">
                                        {selectedInstForDetail.registration_number || '-'}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-slate-400 block font-medium">Kontak (Telepon &amp; Email)</span>
                                    <span className="text-slate-800 mt-0.5 block">
                                        {selectedInstForDetail.phone || '-'}{' '}
                                        {selectedInstForDetail.email ? `(${selectedInstForDetail.email})` : ''}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-slate-400 block font-medium">Alamat Lembaga</span>
                                    <span className="text-slate-800 mt-0.5 block">
                                        {selectedInstForDetail.address || '-'}
                                    </span>
                                </div>
                            </div>

                            {selectedInstForDetail.letterhead && (
                                <div className="pt-3 border-t border-slate-100">
                                    <span className="text-xs font-semibold text-slate-500 block mb-1.5">
                                        Pratinjau Kop Surat Resmi Rapor:
                                    </span>
                                    <img
                                        src={`/storage/${selectedInstForDetail.letterhead}`}
                                        alt="Kop Surat"
                                        className="w-full max-h-24 object-contain rounded border border-slate-200 bg-slate-50 p-1"
                                    />
                                </div>
                            )}
                        </div>
                    )}
                </>
            )}

            {/* TAB CONTENT 2: PROGRAM PESANTREN (Tamjid) */}
            {activeTab === 'programs' && (
                <div className="space-y-4">
                    <div className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-md text-xs text-emerald-900">
                        <p className="font-semibold">Program Pesantren (Sumber Data: Tamjid)</p>
                        <p className="mt-0.5 text-emerald-800">
                            Pendidikan mengikuti program pesantren yang dikelola dari Tamjid (seperti Kubar dan Tibyan). Gunakan tombol <strong>Sinkronkan Program Tamjid</strong> jika ada perubahan data program di Tamjid.
                        </p>
                    </div>

                    <DataTable
                        columns={programColumns}
                        data={programs}
                        isLoading={isFetchingPrograms}
                        searchPlaceholder="Cari nama program pesantren..."
                    />
                </div>
            )}

            {/* ═══════════════════ MODAL TAMBAH/EDIT INSTITUSI ═══════════════════ */}
            <InstitutionFormModal
                open={modalOpen}
                institution={editingItem}
                programs={programs}
                userProgramId={userProgramId}
                onClose={() => setModalOpen(false)}
                onSaved={(updatedData) => {
                    if (updatedData && selectedInstForDetail?.id === updatedData.id) {
                        setSelectedInstForDetail(updatedData);
                    }
                }}
            />

            {/* ═══════════════════ MODAL IMPOR EXCEL INSTITUSI ═══════════════════ */}
            <Modal
                open={importModalOpen}
                title="Impor Institusi & Jenjang dari Excel"
                onClose={() => {
                    setImportModalOpen(false);
                    setImportFile(null);
                }}
            >
                <form onSubmit={handleImportSubmit} className="space-y-4">
                    <div className="p-3 bg-blue-50 border border-blue-200 rounded-md">
                        <div className="flex items-start gap-2">
                            <FileSpreadsheet className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
                            <div className="text-xs text-blue-800 space-y-1">
                                <p className="font-semibold">Format Pengisian Data</p>
                                <p>
                                    Anda dapat mengimpor institusi sekaligus daftar jenjangnya (dipisahkan koma). Gunakan template resmi untuk menghindari kesalahan format.
                                </p>
                                <button
                                    type="button"
                                    onClick={handleDownloadTemplate}
                                    className="inline-flex items-center gap-1 font-bold text-blue-700 hover:text-blue-900 underline mt-1 cursor-pointer"
                                >
                                    <FileDown className="w-3.5 h-3.5" /> Unduh Template Excel (.xlsx)
                                </button>
                            </div>
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                            Pilih File Excel (.xlsx / .xls / .csv)
                        </label>
                        <input
                            type="file"
                            required
                            accept=".xlsx,.xls,.csv"
                            onChange={(e) => setImportFile(e.target.files?.[0] || null)}
                            className="block w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100 cursor-pointer border border-slate-300 rounded-md p-1"
                        />
                        {importFile && (
                            <p className="text-[11px] text-emerald-700 font-medium mt-1">
                                File terpilih: {importFile.name} ({(importFile.size / 1024).toFixed(1)} KB)
                            </p>
                        )}
                    </div>

                    <div className="pt-2 flex justify-end gap-3 border-t border-slate-100">
                        <button
                            type="button"
                            onClick={() => {
                                setImportModalOpen(false);
                                setImportFile(null);
                            }}
                            className="px-4 py-2 text-xs font-semibold text-slate-600 border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                        >
                            Batal
                        </button>
                        <button
                            type="submit"
                            disabled={isImporting || !importFile}
                            className="px-4 py-2 text-xs font-bold text-white bg-emerald-700 rounded-md hover:bg-emerald-800 disabled:opacity-50 flex items-center gap-1.5 cursor-pointer shadow-xs"
                        >
                            <Upload className="w-4 h-4" />
                            {isImporting ? 'Memproses File...' : 'Mulai Impor'}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* ═══════════════════ MODAL KELOLA JENJANG / TINGKAT ═══════════════════ */}
            <Modal
                open={!!selectedInstForLevels}
                title={`Jenjang / Tingkat: ${selectedInstForLevels?.name || ''}`}
                onClose={() => setSelectedInstForLevels(null)}
            >
                <div className="space-y-5">
                    <form onSubmit={handleAddEducation} className="flex gap-2">
                        <input
                            type="text"
                            required
                            placeholder={selectedInstForLevels?.progression_type === 'leveling' ? 'Contoh: Juz 30' : 'Contoh: Ula 1 / Kelas 7'}
                            value={newLevelName}
                            onChange={(e) => setNewLevelName(e.target.value)}
                            className="flex-1 px-3 py-2 border border-slate-300 rounded-md text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                        />
                        <input
                            type="number"
                            min="1"
                            required
                            placeholder="Level"
                            value={newLevelOrder}
                            onChange={(e) => setNewLevelOrder(e.target.value)}
                            className="w-20 px-3 py-2 border border-slate-300 rounded-md text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                        />
                        <button
                            type="submit"
                            className="px-3.5 py-2 bg-[#0b57d0] text-white rounded-md text-sm font-semibold hover:bg-[#0842a0] flex items-center gap-1 cursor-pointer"
                        >
                            <Plus className="w-4 h-4" /> Tambah
                        </button>
                    </form>

                    <div className="border border-slate-200 rounded-md divide-y divide-slate-100 max-h-64 overflow-y-auto">
                        {educations.length === 0 ? (
                            <div className="p-6 text-center text-xs text-slate-400">Belum ada tingkat terdaftar</div>
                        ) : (
                            educations.map((item) => (
                                <div key={item.id} className="p-3 flex items-center justify-between text-sm">
                                    <div className="flex items-center gap-3">
                                        <span className="w-6 h-6 rounded-md bg-slate-100 text-slate-600 font-bold text-xs flex items-center justify-center">
                                            {item.level}
                                        </span>
                                        <span className="font-semibold text-slate-800">{item.name}</span>
                                    </div>
                                    <button
                                        onClick={async () => {
                                            try {
                                                await deleteEducation(item.id).unwrap();
                                                toast.success('Jenjang dihapus');
                                            } catch (err) {
                                                toast.error('Gagal menghapus');
                                            }
                                        }}
                                        className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </Modal>

            {/* Confirm Delete Institusi */}
            <ConfirmDialog
                open={!!deleteTarget}
                title="Hapus Institusi Pendidikan"
                message={`Yakin ingin menghapus ${deleteTarget?.name}? Data tingkat kelas terkait juga akan terhapus.`}
                onConfirm={handleDelete}
                onCancel={() => setDeleteTarget(null)}
                isLoading={isDeleting}
            />
        </div>
    );
}
