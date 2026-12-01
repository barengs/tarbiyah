import React, { useState, useMemo } from 'react';
import {
    useGetOrganizationStructuresQuery,
    useCreateOrganizationStructureMutation,
    useUpdateOrganizationStructureMutation,
    useDeleteOrganizationStructureMutation,
} from '../../store/slices/organizationStructureApi';
import { useGetInstitutionsQuery } from '../../store/slices/institutionApi';
import { useGetTeachersQuery } from '../../store/slices/teacherApi';
import { useGetPositionsQuery } from '../../store/slices/positionApi';
import { Link } from 'react-router-dom';
import OrganizationChartView from '../../components/organisms/OrganizationChartView';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import {
    Network,
    Plus,
    Edit2,
    Trash2,
    Eye,
    Search,
    Building2,
    Users,
    ArrowUp,
    ArrowDown,
    UserPlus,
    X,
} from 'lucide-react';
import { toast } from 'react-toastify';

const DIVISION_SUGGESTIONS = [
    'Pimpinan',
    'Kurikulum',
    'Kesiswaan',
    'Sarana & Prasarana',
    'Tata Usaha',
    'Keuangan',
    'Humas & Wali Santri',
    'Keagamaan & Tahfidz',
];

const createEmptyMember = (index = 0) => ({
    temp_key: `m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}_${index}`,
    parent_temp_key: '',
    teacher_id: '',
    position_id: '',
    person_name: '',
    position: '',
    division: '',
    responsibilities: '',
});

export default function OrganizationStructurePage() {
    const [instFilter, setInstFilter] = useState('');
    const [search, setSearch] = useState('');

    const { data: instData } = useGetInstitutionsQuery();
    const institutions = instData?.data || [];

    const { data: teachersData } = useGetTeachersQuery();
    const teachers = teachersData?.data || [];

    const { data: positionsData } = useGetPositionsQuery({ active_only: 1 });
    const positions = positionsData?.data || [];

    const { data: structuresData, isLoading } = useGetOrganizationStructuresQuery({
        ...(instFilter && { educational_institution_id: instFilter }),
        ...(search.trim() && { search: search.trim() }),
    });
    const structures = structuresData?.data || [];

    const [createStructure, { isLoading: isCreating }] = useCreateOrganizationStructureMutation();
    const [updateStructure, { isLoading: isUpdating }] = useUpdateOrganizationStructureMutation();
    const [deleteStructure, { isLoading: isDeleting }] = useDeleteOrganizationStructureMutation();

    // Form Modal State
    const [formOpen, setFormOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [institutionId, setInstitutionId] = useState('');
    const [name, setName] = useState('');
    const [periodLabel, setPeriodLabel] = useState('');
    const [description, setDescription] = useState('');
    const [isActive, setIsActive] = useState(true);
    const [members, setMembers] = useState([]);

    // Preview Modal & Delete Confirm
    const [previewItem, setPreviewItem] = useState(null);
    const [deleteTarget, setDeleteTarget] = useState(null);

    const openCreateModal = () => {
        setEditingItem(null);
        setInstitutionId(instFilter || '');
        const selectedInst = institutions.find((i) => String(i.id) === String(instFilter));
        setName(selectedInst ? `Struktur Organisasi ${selectedInst.name || selectedInst.institution_name}` : '');
        setPeriodLabel('');
        setDescription('');
        setIsActive(true);
        setMembers([createEmptyMember(0)]);
        setFormOpen(true);
    };

    const openEditModal = (item) => {
        setEditingItem(item);
        setInstitutionId(String(item.educational_institution_id || ''));
        setName(item.name || '');
        setPeriodLabel(item.period_label || '');
        setDescription(item.description || '');
        setIsActive(Boolean(item.is_active));

        const rawMembers = item.members || [];
        const idToTempKey = new Map();
        rawMembers.forEach((m) => {
            idToTempKey.set(Number(m.id), `existing_${m.id}`);
        });

        const mapped = rawMembers.map((m) => ({
            temp_key: idToTempKey.get(Number(m.id)),
            parent_temp_key: m.parent_id ? idToTempKey.get(Number(m.parent_id)) || '' : '',
            teacher_id: m.teacher_id ? String(m.teacher_id) : '',
            position_id: m.position_id ? String(m.position_id) : '',
            person_name: m.person_name || '',
            position: m.position || '',
            division: m.division || '',
            responsibilities: m.responsibilities || '',
        }));

        setMembers(mapped.length > 0 ? mapped : [createEmptyMember(0)]);
        setFormOpen(true);
    };

    const handleInstitutionChange = (val) => {
        setInstitutionId(val);
        if (!editingItem && val && !name.trim()) {
            const inst = institutions.find((i) => String(i.id) === String(val));
            if (inst) {
                setName(`Struktur Organisasi ${inst.name || inst.institution_name}`);
            }
        }
    };

    const handleAddMember = () => {
        setMembers((prev) => [...prev, createEmptyMember(prev.length)]);
    };

    const handleRemoveMember = (tempKey) => {
        setMembers((prev) =>
            prev
                .filter((m) => m.temp_key !== tempKey)
                .map((m) => (m.parent_temp_key === tempKey ? { ...m, parent_temp_key: '' } : m))
        );
    };

    const handleMemberChange = (tempKey, field, value) => {
        setMembers((prev) =>
            prev.map((m) => {
                if (m.temp_key !== tempKey) return m;
                if (field === 'teacher_id') {
                    const teacher = teachers.find((t) => String(t.id) === String(value));
                    return {
                        ...m,
                        teacher_id: value,
                        person_name: teacher ? teacher.name : m.person_name,
                    };
                }
                if (field === 'position_id') {
                    const pos = positions.find((p) => String(p.id) === String(value));
                    return {
                        ...m,
                        position_id: value,
                        position: pos ? pos.name : (value === '' ? '' : m.position),
                        division: pos && pos.default_division ? pos.default_division : m.division,
                        responsibilities: pos && pos.description && !m.responsibilities ? pos.description : m.responsibilities,
                    };
                }
                return { ...m, [field]: value };
            })
        );
    };

    const handleMoveMember = (index, direction) => {
        const targetIndex = index + direction;
        if (targetIndex < 0 || targetIndex >= members.length) return;
        const copy = [...members];
        const [moved] = copy.splice(index, 1);
        copy.splice(targetIndex, 0, moved);
        setMembers(copy);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!institutionId) {
            toast.error('Silakan pilih Jenjang Pendidikan terlebih dahulu');
            return;
        }
        const validMembers = members.filter((m) => m.person_name.trim() && m.position.trim());
        if (validMembers.length === 0) {
            toast.error('Minimal harus ada 1 orang dengan jabatan dan nama terisi');
            return;
        }

        const payload = {
            educational_institution_id: Number(institutionId),
            name: name.trim(),
            period_label: periodLabel.trim() || null,
            description: description.trim() || null,
            is_active: isActive,
            members: validMembers.map((m, idx) => ({
                temp_key: m.temp_key,
                parent_temp_key: m.parent_temp_key || null,
                teacher_id: m.teacher_id ? Number(m.teacher_id) : null,
                position_id: m.position_id && m.position_id !== '__manual__' ? Number(m.position_id) : null,
                person_name: m.person_name.trim(),
                position: m.position.trim(),
                division: m.division.trim() || null,
                responsibilities: m.responsibilities.trim() || null,
                sort_order: idx + 1,
            })),
        };

        try {
            if (editingItem) {
                await updateStructure({ id: editingItem.id, ...payload }).unwrap();
                toast.success('Struktur organisasi berhasil diperbarui');
            } else {
                await createStructure(payload).unwrap();
                toast.success('Struktur organisasi berhasil dibuat');
            }
            setFormOpen(false);
        } catch (err) {
            toast.error(err?.data?.message || 'Gagal menyimpan struktur organisasi');
        }
    };

    const handleDelete = async () => {
        if (!deleteTarget) return;
        try {
            await deleteStructure(deleteTarget.id).unwrap();
            toast.success('Struktur organisasi berhasil dihapus');
            setDeleteTarget(null);
        } catch (err) {
            toast.error(err?.data?.message || 'Gagal menghapus struktur organisasi');
        }
    };

    return (
        <div className="space-y-4">
            {/* Header */}
            <div className="bg-white border border-slate-200 rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <div className="flex items-center gap-2">
                        <Network className="w-5 h-5 text-[#093c30]" />
                        <h1 className="text-lg font-bold text-slate-900">Struktur Organisasi Sekolah</h1>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                        Mengatur susunan jabatan, personil, dan koordinasi berbagai fungsi &amp; kegiatan sekolah per jenjang pendidikan.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={openCreateModal}
                    className="px-3.5 py-2 bg-[#0b57d0] hover:bg-blue-700 text-white rounded-md text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                >
                    <Plus className="w-4 h-4" />
                    Create Struktur
                </button>
            </div>

            {/* Filter Bar */}
            <div className="bg-white border border-slate-200 rounded-md p-3 flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        placeholder="Cari nama struktur, jabatan, atau nama personil..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded focus:ring-1 focus:ring-[#093c30] focus:border-[#093c30] outline-none"
                    />
                </div>
                <select
                    value={instFilter}
                    onChange={(e) => setInstFilter(e.target.value)}
                    className="sm:w-72 px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded bg-white text-slate-800"
                >
                    <option value="">Semua Jenjang Pendidikan</option>
                    {institutions.map((inst) => (
                        <option key={inst.id} value={inst.id}>
                            {inst.name || inst.institution_name}
                        </option>
                    ))}
                </select>
            </div>

            {/* List Struktur */}
            {isLoading ? (
                <div className="bg-white border border-slate-200 rounded-md p-8 text-center text-xs text-slate-500">
                    Memuat data struktur organisasi...
                </div>
            ) : structures.length === 0 ? (
                <div className="bg-white border border-dashed border-slate-300 rounded-md p-10 text-center space-y-2">
                    <Network className="w-10 h-10 text-slate-300 mx-auto" />
                    <p className="text-sm font-semibold text-slate-700">Belum ada struktur organisasi</p>
                    <p className="text-xs text-slate-500">
                        Klik tombol <strong>Create Struktur</strong> untuk memilih jenjang pendidikan dan menentukan susunan personilnya.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {structures.map((item) => (
                        <div
                            key={item.id}
                            className="bg-white border border-slate-200 rounded-md p-4 flex flex-col justify-between gap-3 hover:border-slate-300 transition-colors"
                        >
                            <div className="space-y-2">
                                <div className="flex items-start justify-between gap-2">
                                    <div>
                                        <div className="flex flex-wrap items-center gap-1.5 mb-1">
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
                                                <Building2 className="w-3 h-3" />
                                                {item.institution?.name || item.institution?.institution_name || '-'}
                                            </span>
                                            {item.period_label && (
                                                <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold">
                                                    {item.period_label}
                                                </span>
                                            )}
                                            <span
                                                className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                                                    item.is_active
                                                        ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                                                        : 'bg-slate-100 text-slate-600 border-slate-200'
                                                }`}
                                            >
                                                {item.is_active ? 'Aktif' : 'Arsip'}
                                            </span>
                                        </div>
                                        <h3 className="text-sm font-bold text-slate-900">{item.name}</h3>
                                    </div>
                                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 text-slate-700 text-[11px] font-semibold shrink-0">
                                        <Users className="w-3.5 h-3.5" />
                                        {item.members_count ?? item.members?.length ?? 0} Orang
                                    </span>
                                </div>

                                {item.description && (
                                    <p className="text-xs text-slate-600 line-clamp-2">{item.description}</p>
                                )}

                                {item.members && item.members.length > 0 && (
                                    <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-1.5">
                                        {item.members.slice(0, 5).map((m) => (
                                            <span
                                                key={m.id}
                                                className="px-2 py-0.5 rounded bg-slate-50 border border-slate-200 text-[11px] text-slate-700"
                                            >
                                                <strong>{m.position}:</strong> {m.person_name}
                                            </span>
                                        ))}
                                        {item.members.length > 5 && (
                                            <span className="px-2 py-0.5 text-[11px] text-slate-500">
                                                +{item.members.length - 5} lainnya
                                            </span>
                                        )}
                                    </div>
                                )}
                            </div>

                            <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => setPreviewItem(item)}
                                    className="px-2.5 py-1 text-xs font-semibold border border-slate-300 text-slate-700 hover:bg-slate-50 rounded flex items-center gap-1 cursor-pointer"
                                >
                                    <Eye className="w-3.5 h-3.5" />
                                    Lihat Bagan
                                </button>
                                <button
                                    type="button"
                                    onClick={() => openEditModal(item)}
                                    className="px-2.5 py-1 text-xs font-semibold border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded flex items-center gap-1 cursor-pointer"
                                >
                                    <Edit2 className="w-3.5 h-3.5" />
                                    Edit
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setDeleteTarget(item)}
                                    className="px-2.5 py-1 text-xs font-semibold border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 rounded flex items-center gap-1 cursor-pointer"
                                >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    Hapus
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Modal Form Create / Edit Struktur */}
            <Modal
                open={formOpen}
                onClose={() => setFormOpen(false)}
                title={editingItem ? 'Edit Struktur Organisasi' : 'Create Struktur Organisasi'}
                maxWidth="max-w-4xl"
            >
                <form onSubmit={handleSubmit} className="space-y-4">
                    {/* Langkah 1: Pilih Jenjang Pendidikan */}
                    <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md space-y-3">
                        <div className="text-xs font-bold text-[#093c30] uppercase tracking-wider">
                            1. Pilih Jenjang Pendidikan &amp; Identitas Struktur
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    Jenjang Pendidikan *
                                </label>
                                <select
                                    value={institutionId}
                                    onChange={(e) => handleInstitutionChange(e.target.value)}
                                    required
                                    className="w-full px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded bg-white"
                                >
                                    <option value="">-- Pilih Jenjang Pendidikan --</option>
                                    {institutions.map((inst) => (
                                        <option key={inst.id} value={inst.id}>
                                            {inst.name || inst.institution_name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    Nama Struktur Organisasi *
                                </label>
                                <input
                                    type="text"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    placeholder="Contoh: Struktur Organisasi Madrasah Diniyah Ulya"
                                    required
                                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded bg-white"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    Periode / Tahun Ajaran
                                </label>
                                <input
                                    type="text"
                                    value={periodLabel}
                                    onChange={(e) => setPeriodLabel(e.target.value)}
                                    placeholder="Contoh: TA 1446/1447 H"
                                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded bg-white"
                                />
                            </div>
                            <div className="flex items-end pb-1">
                                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={isActive}
                                        onChange={(e) => setIsActive(e.target.checked)}
                                        className="rounded border-slate-300"
                                    />
                                    Jadikan struktur aktif untuk jenjang ini
                                </label>
                            </div>
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Deskripsi Koordinasi Fungsi &amp; Kegiatan
                            </label>
                            <textarea
                                rows={2}
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                placeholder="Catatan umum koordinasi antar bidang, kurikulum, kesiswaan, dan kegiatan sekolah..."
                                className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded bg-white"
                            />
                        </div>
                    </div>

                    {/* Langkah 2: Tentukan Orang-orang dalam Struktur */}
                    <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                            <div>
                                <div className="text-xs font-bold text-[#093c30] uppercase tracking-wider">
                                    2. Tentukan Personil, Jabatan &amp; Fungsi Koordinasi
                                </div>
                                <p className="text-[11px] text-slate-500">
                                    {institutionId
                                        ? 'Pilih dari daftar Guru/Pendidik atau ketik nama personil secara manual.'
                                        : 'Pilih Jenjang Pendidikan terlebih dahulu sebelum menentukan personil.'}
                                </p>
                            </div>
                            <button
                                type="button"
                                disabled={!institutionId}
                                onClick={handleAddMember}
                                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded text-xs font-semibold flex items-center gap-1 cursor-pointer"
                            >
                                <UserPlus className="w-3.5 h-3.5" />
                                Tambah Orang
                            </button>
                        </div>

                        <datalist id="org-division-suggestions">
                            {DIVISION_SUGGESTIONS.map((d) => (
                                <option key={d} value={d} />
                            ))}
                        </datalist>

                        {!institutionId ? (
                            <div className="p-6 text-center text-xs text-slate-500 border border-dashed border-slate-300 rounded-md bg-slate-50">
                                Silakan pilih <strong>Jenjang Pendidikan</strong> di atas terlebih dahulu.
                            </div>
                        ) : (
                            <div className="space-y-2.5 max-h-[45vh] overflow-y-auto pr-1">
                                {members.map((m, idx) => (
                                    <div
                                        key={m.temp_key}
                                        className="p-3 border border-slate-200 rounded-md bg-white space-y-2.5"
                                    >
                                        <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                                            <span className="text-[11px] font-bold text-slate-600">
                                                Anggota #{idx + 1}
                                            </span>
                                            <div className="flex items-center gap-1">
                                                <button
                                                    type="button"
                                                    disabled={idx === 0}
                                                    onClick={() => handleMoveMember(idx, -1)}
                                                    className="p-1 text-slate-500 hover:text-slate-800 disabled:opacity-30 cursor-pointer"
                                                    title="Naikkan urutan"
                                                >
                                                    <ArrowUp className="w-3.5 h-3.5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={idx === members.length - 1}
                                                    onClick={() => handleMoveMember(idx, 1)}
                                                    className="p-1 text-slate-500 hover:text-slate-800 disabled:opacity-30 cursor-pointer"
                                                    title="Turunkan urutan"
                                                >
                                                    <ArrowDown className="w-3.5 h-3.5" />
                                                </button>
                                                {members.length > 1 && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleRemoveMember(m.temp_key)}
                                                        className="p-1 text-rose-500 hover:text-rose-700 cursor-pointer"
                                                        title="Hapus anggota"
                                                    >
                                                        <X className="w-3.5 h-3.5" />
                                                    </button>
                                                )}
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                                            <div>
                                                <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                                                    Pilih Guru / Pendidik (Opsional)
                                                </label>
                                                <select
                                                    value={m.teacher_id}
                                                    onChange={(e) => handleMemberChange(m.temp_key, 'teacher_id', e.target.value)}
                                                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                                                >
                                                    <option value="">-- Input Manual / Non-Guru --</option>
                                                    {teachers.map((t) => (
                                                        <option key={t.id} value={t.id}>
                                                            {t.name}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                                                    Nama Personil *
                                                </label>
                                                <input
                                                    type="text"
                                                    value={m.person_name}
                                                    onChange={(e) => handleMemberChange(m.temp_key, 'person_name', e.target.value)}
                                                    placeholder="Nama lengkap..."
                                                    required
                                                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded"
                                                />
                                            </div>
                                            <div>
                                                <div className="flex items-center justify-between mb-0.5">
                                                    <label className="block text-[11px] font-semibold text-slate-600">
                                                        Jabatan / Posisi *
                                                    </label>
                                                    <Link
                                                        to="/kurikulum/jabatan"
                                                        className="text-[10px] text-blue-600 hover:underline font-semibold"
                                                        title="Kelola Master Data Jabatan"
                                                    >
                                                        + Master Jabatan
                                                    </Link>
                                                </div>
                                                <select
                                                    value={m.position_id || (m.position ? '__manual__' : '')}
                                                    onChange={(e) => handleMemberChange(m.temp_key, 'position_id', e.target.value)}
                                                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                                                    required={!m.position}
                                                >
                                                    <option value="">-- Pilih Jabatan --</option>
                                                    {positions.map((pos) => (
                                                        <option key={pos.id} value={pos.id}>
                                                            {pos.name}
                                                        </option>
                                                    ))}
                                                    <option value="__manual__">Lainnya (Input Manual)</option>
                                                </select>
                                                {(m.position_id === '__manual__' || (!m.position_id && m.position)) && (
                                                    <input
                                                        type="text"
                                                        value={m.position}
                                                        onChange={(e) => handleMemberChange(m.temp_key, 'position', e.target.value)}
                                                        placeholder="Ketik nama jabatan..."
                                                        required
                                                        className="w-full mt-1.5 px-2.5 py-1.5 text-xs border border-slate-300 rounded"
                                                    />
                                                )}
                                            </div>
                                            <div>
                                                <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                                                    Bidang / Fungsi Koordinasi
                                                </label>
                                                <input
                                                    type="text"
                                                    list="org-division-suggestions"
                                                    value={m.division}
                                                    onChange={(e) => handleMemberChange(m.temp_key, 'division', e.target.value)}
                                                    placeholder="Misal: Kurikulum"
                                                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded"
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                            <div>
                                                <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                                                    Atasan Langsung / Melapor Ke
                                                </label>
                                                <select
                                                    value={m.parent_temp_key}
                                                    onChange={(e) => handleMemberChange(m.temp_key, 'parent_temp_key', e.target.value)}
                                                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                                                >
                                                    <option value="">-- Pimpinan Tertinggi (Tidak Ada Atasan) --</option>
                                                    {members
                                                        .filter((other) => other.temp_key !== m.temp_key)
                                                        .map((other, oIdx) => (
                                                            <option key={other.temp_key} value={other.temp_key}>
                                                                #{members.findIndex((x) => x.temp_key === other.temp_key) + 1}{' '}
                                                                {other.position || 'Jabatan'} - {other.person_name || `Anggota ${oIdx + 1}`}
                                                            </option>
                                                        ))}
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                                                    Tugas &amp; Koordinasi Kegiatan
                                                </label>
                                                <input
                                                    type="text"
                                                    value={m.responsibilities}
                                                    onChange={(e) => handleMemberChange(m.temp_key, 'responsibilities', e.target.value)}
                                                    placeholder="Contoh: Mengkoordinir jadwal KBM, evaluasi, dan ujian..."
                                                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                        <button
                            type="button"
                            onClick={() => setFormOpen(false)}
                            className="px-4 py-1.5 text-xs font-semibold border border-slate-300 text-slate-700 rounded hover:bg-slate-50 cursor-pointer"
                        >
                            Batal
                        </button>
                        <button
                            type="submit"
                            disabled={isCreating || isUpdating || !institutionId}
                            className="px-4 py-1.5 text-xs font-bold bg-[#0b57d0] hover:bg-blue-700 disabled:opacity-50 text-white rounded cursor-pointer"
                        >
                            {isCreating || isUpdating ? 'Menyimpan...' : 'Simpan Struktur'}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Modal Preview Bagan */}
            <Modal
                open={Boolean(previewItem)}
                onClose={() => setPreviewItem(null)}
                title={`Bagan Struktur: ${previewItem?.institution?.name || previewItem?.institution?.institution_name || ''}`}
                maxWidth="max-w-5xl"
            >
                <OrganizationChartView structure={previewItem} />
            </Modal>

            {/* Konfirmasi Hapus */}
            <ConfirmDialog
                open={Boolean(deleteTarget)}
                title="Hapus Struktur Organisasi"
                message={`Yakin ingin menghapus "${deleteTarget?.name}"?`}
                onConfirm={handleDelete}
                onCancel={() => setDeleteTarget(null)}
                isLoading={isDeleting}
            />
        </div>
    );
}
