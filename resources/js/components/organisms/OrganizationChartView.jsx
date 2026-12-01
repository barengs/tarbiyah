import React, { useMemo, useState } from 'react';
import { Network, Table2, User, Briefcase, GraduationCap, GitBranch } from 'lucide-react';

function buildHierarchyTree(members = []) {
    const map = new Map();
    const roots = [];

    members.forEach((m) => {
        map.set(Number(m.id), { ...m, children: [] });
    });

    members.forEach((m) => {
        const node = map.get(Number(m.id));
        const parentId = m.parent_id ? Number(m.parent_id) : null;
        if (parentId && map.has(parentId) && parentId !== Number(m.id)) {
            map.get(parentId).children.push(node);
        } else {
            roots.push(node);
        }
    });

    return roots;
}

function OrgTreeNode({ node, depth = 0 }) {
    const isRoot = depth === 0;
    return (
        <div className="flex flex-col items-center">
            <div
                className={`min-w-[210px] max-w-[260px] rounded-lg border px-3.5 py-2.5 text-center shadow-xs transition-colors ${
                    isRoot
                        ? 'bg-[#093c30] text-white border-[#093c30]'
                        : depth === 1
                        ? 'bg-emerald-50 text-slate-900 border-emerald-200'
                        : 'bg-white text-slate-800 border-slate-200'
                }`}
            >
                {node.division && (
                    <div
                        className={`text-[10px] font-bold uppercase tracking-wider mb-1 ${
                            isRoot ? 'text-emerald-200' : 'text-emerald-700'
                        }`}
                    >
                        {node.division}
                    </div>
                )}
                <div className={`text-xs font-bold ${isRoot ? 'text-white' : 'text-slate-900'}`}>
                    {node.position}
                </div>
                <div
                    className={`mt-1 flex items-center justify-center gap-1 text-xs font-semibold ${
                        isRoot ? 'text-emerald-50' : 'text-slate-700'
                    }`}
                >
                    {node.teacher_id ? (
                        <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                        <User className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span className="truncate">{node.person_name}</span>
                </div>
                {node.responsibilities && (
                    <p
                        className={`mt-1.5 text-[10px] leading-snug line-clamp-2 ${
                            isRoot ? 'text-emerald-100/85' : 'text-slate-500'
                        }`}
                        title={node.responsibilities}
                    >
                        {node.responsibilities}
                    </p>
                )}
            </div>

            {node.children && node.children.length > 0 && (
                <div className="flex flex-col items-center">
                    <div className="w-0.5 h-5 bg-slate-300" />
                    {node.children.length > 1 && (
                        <div className="w-full px-6">
                            <div className="h-0.5 bg-slate-300" />
                        </div>
                    )}
                    <div className="flex flex-wrap justify-center gap-4 pt-3">
                        {node.children.map((child) => (
                            <div key={child.id} className="flex flex-col items-center">
                                <OrgTreeNode node={child} depth={depth + 1} />
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

export default function OrganizationChartView({ structure }) {
    const [viewMode, setViewMode] = useState('chart'); // 'chart' | 'table'
    const members = structure?.members || [];

    const treeRoots = useMemo(() => buildHierarchyTree(members), [members]);

    if (!structure) {
        return (
            <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-md bg-slate-50/50">
                Belum ada struktur organisasi yang dipilih.
            </div>
        );
    }

    return (
        <div className="space-y-4">
            {/* Header Info Struktur & Toggle Tampilan */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-md p-3">
                <div>
                    <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900">{structure.name}</h3>
                        {structure.period_label && (
                            <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-blue-50 text-blue-700 border border-blue-200">
                                {structure.period_label}
                            </span>
                        )}
                        <span
                            className={`px-2 py-0.5 text-[10px] font-bold rounded border ${
                                structure.is_active
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-slate-100 text-slate-600 border-slate-200'
                            }`}
                        >
                            {structure.is_active ? 'Aktif' : 'Arsip'}
                        </span>
                    </div>
                    {structure.description && (
                        <p className="text-xs text-slate-600 mt-1">{structure.description}</p>
                    )}
                </div>

                <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5 shrink-0">
                    <button
                        type="button"
                        onClick={() => setViewMode('chart')}
                        className={`px-2.5 py-1 text-xs font-semibold rounded flex items-center gap-1.5 transition-colors cursor-pointer ${
                            viewMode === 'chart'
                                ? 'bg-[#093c30] text-white'
                                : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                        <Network className="w-3.5 h-3.5" />
                        Bagan Hierarki
                    </button>
                    <button
                        type="button"
                        onClick={() => setViewMode('table')}
                        className={`px-2.5 py-1 text-xs font-semibold rounded flex items-center gap-1.5 transition-colors cursor-pointer ${
                            viewMode === 'table'
                                ? 'bg-[#093c30] text-white'
                                : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                        <Table2 className="w-3.5 h-3.5" />
                        Tabel Koordinasi ({members.length})
                    </button>
                </div>
            </div>

            {members.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-md">
                    Belum ada anggota yang ditetapkan dalam struktur organisasi ini.
                </div>
            ) : viewMode === 'chart' ? (
                <div className="border border-slate-200 rounded-md bg-slate-50/40 p-6 overflow-x-auto">
                    <div className="min-w-max flex flex-col items-center gap-8">
                        {treeRoots.map((root) => (
                            <OrgTreeNode key={root.id} node={root} depth={0} />
                        ))}
                    </div>
                </div>
            ) : (
                <div className="border border-slate-200 rounded-md overflow-x-auto">
                    <table className="w-full text-xs text-left">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px]">
                            <tr>
                                <th className="px-3 py-2.5 text-center w-10">No</th>
                                <th className="px-3 py-2.5">Jabatan</th>
                                <th className="px-3 py-2.5">Bidang / Fungsi</th>
                                <th className="px-3 py-2.5">Nama Personil</th>
                                <th className="px-3 py-2.5">Atasan / Koordinasi</th>
                                <th className="px-3 py-2.5">Tugas &amp; Kegiatan</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {members.map((m, idx) => (
                                <tr key={m.id} className="hover:bg-slate-50">
                                    <td className="px-3 py-2.5 text-center text-slate-500">{idx + 1}</td>
                                    <td className="px-3 py-2.5 font-bold text-slate-900">{m.position}</td>
                                    <td className="px-3 py-2.5">
                                        {m.division ? (
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
                                                <Briefcase className="w-3 h-3" />
                                                {m.division}
                                            </span>
                                        ) : (
                                            <span className="text-slate-400">-</span>
                                        )}
                                    </td>
                                    <td className="px-3 py-2.5 font-semibold text-slate-800">
                                        <span className="inline-flex items-center gap-1.5">
                                            {m.teacher_id ? (
                                                <GraduationCap className="w-3.5 h-3.5 text-emerald-700" />
                                            ) : (
                                                <User className="w-3.5 h-3.5 text-slate-400" />
                                            )}
                                            {m.person_name}
                                        </span>
                                    </td>
                                    <td className="px-3 py-2.5 text-slate-600">
                                        {m.parent ? (
                                            <span className="inline-flex items-center gap-1">
                                                <GitBranch className="w-3 h-3 text-slate-400" />
                                                {m.parent.position} ({m.parent.person_name})
                                            </span>
                                        ) : (
                                            <span className="text-slate-400">Pimpinan Tertinggi</span>
                                        )}
                                    </td>
                                    <td className="px-3 py-2.5 text-slate-600 max-w-xs">
                                        {m.responsibilities || '-'}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
