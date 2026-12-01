import React, { useState } from 'react';
import {
    useGetPositionsQuery,
    useCreatePositionMutation,
    useUpdatePositionMutation,
    useDeletePositionMutation,
} from '../../store/slices/positionApi';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { Briefcase, Plus, Edit2, Trash2, Search } from 'lucide-react';
import { toast } from 'react-toastify';

export default function PositionPage() {
    const [search, setSearch] = useState('');
    const { data: res, isLoading } = useGetPositionsQuery(
        search.trim() ? { search: search.trim() } : undefined
    );
    const positions = res?.data || [];

    const [createPosition, { isLoading: isCreating }] = useCreatePositionMutation();
    const [updatePosition, { isLoading: isUpdating }] = useUpdatePositionMutation();
    const [deletePosition, { isLoading: isDeleting }] = useDeletePositionMutation();

    const [modalOpen, setModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [deleteTarget, setDeleteTarget] = useState(null);

    const [code, setCode] = useState('');
    const [name, setName] = useState('');
    const [defaultDivision, setDefaultDivision] = useState('');
    const [description, setDescription] = useState('');
    const [sortOrder, setSortOrder] = useState(0);
    const [isActive, setIsActive] = useState(true);

    const openCreateModal = () => {
        setEditingItem(null);
        setCode('');
        setName('');
        setDefaultDivision('');
        setDescription('');
        setSortOrder(positions.length + 1);
        setIsActive(true);
        setModalOpen(true);
    };

    const openEditModal = (item) => {
        setEditingItem(item);
        setCode(item.code || '');
        setName(item.name || '');
        setDefaultDivision(item.default_division || '');
        setDescription(item.description || '');
        setSortOrder(item.sort_order ?? 0);
        setIsActive(Boolean(item.is_active));
        setModalOpen(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const payload = {
            code: code.trim() || null,
            name: name.trim(),
            default_division: defaultDivision.trim() || null,
            description: description.trim() || null,
            sort_order: Number(sortOrder) || 0,
            is_active: isActive,
        };

        try {
            if (editingItem) {
                await updatePosition({ id: editingItem.id, ...payload }).unwrap();
                toast.success('Master jabatan berhasil diperbarui');
            } else {
                await createPosition(payload).unwrap();
                toast.success('Master jabatan berhasil ditambahkan');
            }
            setModalOpen(false);
        } catch (err) {
            toast.error(err?.data?.message || 'Gagal menyimpan master jabatan');
        }
    };

    const handleDelete = async () => {
        if (!deleteTarget) return;
        try {
            await deletePosition(deleteTarget.id).unwrap();
            toast.success('Master jabatan berhasil dihapus');
            setDeleteTarget(null);
        } catch (err) {
            toast.error(err?.data?.message || 'Gagal menghapus master jabatan');
        }
    };

    return (
        <div className="space-y-4">
            {/* Header */}
            <div className="bg-white border border-slate-200 rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <div className="flex items-center gap-2">
                        <Briefcase className="w-5 h-5 text-[#093c30]" />
                        <h1 className="text-lg font-bold text-slate-900">Master Data Jabatan</h1>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                        Daftar jabatan / posisi standar yang dapat dipilih saat menyusun Struktur Organisasi sekolah.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={openCreateModal}
                    className="px-3.5 py-2 bg-[#0b57d0] hover:bg-blue-700 text-white rounded-md text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                >
                    <Plus className="w-4 h-4" />
                    Tambah Jabatan
                </button>
            </div>

            {/* Search */}
            <div className="bg-white border border-slate-200 rounded-md p-3">
                <div className="relative max-w-md">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        placeholder="Cari kode, nama jabatan, atau bidang..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded focus:ring-1 focus:ring-[#093c30] focus:border-[#093c30] outline-none"
                    />
                </div>
            </div>

            {/* Table */}
            <div className="bg-white border border-slate-200 rounded-md overflow-x-auto">
                <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px]">
                        <tr>
                            <th className="px-3 py-2.5 text-center w-12">Urutan</th>
                            <th className="px-3 py-2.5">Kode</th>
                            <th className="px-3 py-2.5">Nama Jabatan</th>
                            <th className="px-3 py-2.5">Bidang / Fungsi Default</th>
                            <th className="px-3 py-2.5">Deskripsi Tugas</th>
                            <th className="px-3 py-2.5 text-center">Status</th>
                            <th className="px-3 py-2.5 text-center w-28">Aksi</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {isLoading ? (
                            <tr>
                                <td colSpan={7} className="px-3 py-8 text-center text-slate-500">
                                    Memuat master jabatan...
                                </td>
                            </tr>
                        ) : positions.length === 0 ? (
                            <tr>
                                <td colSpan={7} className="px-3 py-8 text-center text-slate-500">
                                    Belum ada data jabatan.
                                </td>
                            </tr>
                        ) : (
                            positions.map((item) => (
                                <tr key={item.id} className="hover:bg-slate-50">
                                    <td className="px-3 py-2.5 text-center text-slate-500">{item.sort_order}</td>
                                    <td className="px-3 py-2.5 font-mono text-slate-600">{item.code || '-'}</td>
                                    <td className="px-3 py-2.5 font-bold text-slate-900">{item.name}</td>
                                    <td className="px-3 py-2.5">
                                        {item.default_division ? (
                                            <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
                                                {item.default_division}
                                            </span>
                                        ) : (
                                            <span className="text-slate-400">-</span>
                                        )}
                                    </td>
                                    <td className="px-3 py-2.5 text-slate-600 max-w-xs truncate" title={item.description || ''}>
                                        {item.description || '-'}
                                    </td>
                                    <td className="px-3 py-2.5 text-center">
                                        <span
                                            className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                                                item.is_active
                                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                    : 'bg-slate-100 text-slate-600 border-slate-200'
                                            }`}
                                        >
                                            {item.is_active ? 'Aktif' : 'Nonaktif'}
                                        </span>
                                    </td>
                                    <td className="px-3 py-2.5">
                                        <div className="flex items-center justify-center gap-1.5">
                                            <button
                                                type="button"
                                                onClick={() => openEditModal(item)}
                                                className="p-1.5 text-blue-600 hover:bg-blue-50 rounded cursor-pointer"
                                                title="Edit Jabatan"
                                            >
                                                <Edit2 className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setDeleteTarget(item)}
                                                className="p-1.5 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                                                title="Hapus Jabatan"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {/* Modal Form */}
            <Modal
                open={modalOpen}
                onClose={() => setModalOpen(false)}
                title={editingItem ? 'Edit Master Jabatan' : 'Tambah Master Jabatan'}
                maxWidth="max-w-lg"
            >
                <form onSubmit={handleSubmit} className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Nama Jabatan *
                            </label>
                            <input
                                type="text"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="Contoh: Kepala Madrasah"
                                required
                                className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Kode (Opsional)
                            </label>
                            <input
                                type="text"
                                value={code}
                                onChange={(e) => setCode(e.target.value)}
                                placeholder="Contoh: KEPALA"
                                className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded font-mono"
                            />
                        </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Bidang / Fungsi Default
                            </label>
                            <input
                                type="text"
                                value={defaultDivision}
                                onChange={(e) => setDefaultDivision(e.target.value)}
                                placeholder="Contoh: Pimpinan / Kurikulum"
                                className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Urutan Tampil
                            </label>
                            <input
                                type="number"
                                value={sortOrder}
                                onChange={(e) => setSortOrder(e.target.value)}
                                className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded"
                            />
                        </div>
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Deskripsi Tugas Default
                        </label>
                        <textarea
                            rows={2}
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="Tugas pokok & fungsi jabatan ini..."
                            className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded"
                        />
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={isActive}
                            onChange={(e) => setIsActive(e.target.checked)}
                            className="rounded border-slate-300"
                        />
                        Aktif (dapat dipilih di Struktur Organisasi)
                    </label>
                    <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                        <button
                            type="button"
                            onClick={() => setModalOpen(false)}
                            className="px-4 py-1.5 text-xs font-semibold border border-slate-300 text-slate-700 rounded hover:bg-slate-50 cursor-pointer"
                        >
                            Batal
                        </button>
                        <button
                            type="submit"
                            disabled={isCreating || isUpdating}
                            className="px-4 py-1.5 text-xs font-bold bg-[#0b57d0] hover:bg-blue-700 disabled:opacity-50 text-white rounded cursor-pointer"
                        >
                            {isCreating || isUpdating ? 'Menyimpan...' : 'Simpan'}
                        </button>
                    </div>
                </form>
            </Modal>

            <ConfirmDialog
                open={Boolean(deleteTarget)}
                title="Hapus Master Jabatan"
                message={`Yakin ingin menghapus jabatan "${deleteTarget?.name}"?`}
                onConfirm={handleDelete}
                onCancel={() => setDeleteTarget(null)}
                isLoading={isDeleting}
            />
        </div>
    );
}
