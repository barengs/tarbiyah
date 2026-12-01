import React, { useState, useEffect, useMemo } from 'react';
import { useSelector } from 'react-redux';
import { 
    useGetAttendanceSheetQuery,
    useGetDayGridQuery,
    useGetRangeGridQuery,
    useSaveDayGridMutation,
    useSaveMultiDayGridMutation,
    useUpdatePresencesMutation,
    useGetJournalQuery
} from '../store/slices/journalApi';
import { useGetClassGroupsQuery } from '../store/slices/classGroupApi';
import { useGetInstitutionsQuery } from '../store/slices/institutionApi';
import { useGetStudiesQuery } from '../store/slices/studyApi';
import Modal from '../components/ui/Modal';
import PrintAttendanceModal from '../components/organisms/PrintAttendanceModal';
import ActionDropdown from '../components/molecules/ActionDropdown';
import { 
    Calendar, Clock, BookOpen, User, CheckCircle2, AlertTriangle, 
    Zap, Plus, Trash2, Printer, ChevronLeft, ChevronRight, ShieldCheck, Filter, 
    CalendarDays, Users, Award, FileText, Check, HelpCircle, Save,
    CheckCheck, UserX, AlertCircle, RefreshCw, CalendarRange, Layers, Sparkles
} from 'lucide-react';
import { toast } from 'react-toastify';
import { hasPermission, hasAnyPermission } from '../utils/access';

/**
 * Format tanggal lokal YYYY-MM-DD
 */
const getTodayDateString = () => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

/**
 * Hitung rentang pekan aktif pesantren (Sabtu s.d. Kamis)
 * Pekan pesantren dimulai Sabtu (6) s.d Kamis (4)
 */
const getPesantrenWeekRange = (baseDate = new Date()) => {
    const d = new Date(baseDate);
    const day = d.getDay(); // 0: Sun, 1: Mon, ..., 5: Fri, 6: Sat
    const diffToSaturday = day === 6 ? 0 : -(day + 1);
    const sat = new Date(d);
    sat.setDate(d.getDate() + diffToSaturday);

    const thu = new Date(sat);
    thu.setDate(sat.getDate() + 5);

    const format = (dateObj) => {
        const y = dateObj.getFullYear();
        const m = String(dateObj.getMonth() + 1).padStart(2, '0');
        const dt = String(dateObj.getDate()).padStart(2, '0');
        return `${y}-${m}-${dt}`;
    };

    return {
        startDate: format(sat),
        endDate: format(thu),
    };
};

/**
 * Dapatkan nama hari dalam bahasa Indonesia dari string YYYY-MM-DD
 */
const getDayNameFromDate = (dateStr) => {
    if (!dateStr) return '';
    try {
        const parts = dateStr.split('-');
        if (parts.length === 3) {
            const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
            return new Intl.DateTimeFormat('id-ID', { weekday: 'long' }).format(d);
        }
    } catch (e) {
        // ignore
    }
    return '';
};

export default function AttendancePage() {
    // ═══════════════════════════════════════════════════════════
    // ACTIVE TAB UTAMA: FORMULIR vs LEMBAR MATRIKS P1-P16
    // ═══════════════════════════════════════════════════════════
    const user = useSelector((state) => state.auth?.user);
    const canEditPresensi = hasAnyPermission(user, ['presensi.create', 'presensi.update']);
    const canPrintPresensi = hasPermission(user, 'presensi.print');
    const { selectedYearId, selectedQuarterId } = useSelector((state) => state.academicContext || {});
    const [activeTab, setActiveTab] = useState(() => (canEditPresensi ? 'attendance_form' : 'matrix_sheet')); // 'attendance_form' | 'matrix_sheet'
    const [printModalOpen, setPrintModalOpen] = useState(false);

    // Master Jenjang Pendidikan & Rombel sesuai tahun akademik terpilih
    const { data: institutionsData } = useGetInstitutionsQuery();
    const institutions = institutionsData?.data || [];
    const [selectedInstitutionId, setSelectedInstitutionId] = useState('');

    const { data: groupsData } = useGetClassGroupsQuery(
        selectedYearId ? { academic_year_id: selectedYearId } : undefined
    );
    const groups = groupsData?.data || [];
    const [selectedGroupId, setSelectedGroupId] = useState('');

    useEffect(() => {
        setSelectedGroupId('');
    }, [selectedYearId, selectedInstitutionId]);

    const filteredGroups = useMemo(() => {
        if (!selectedInstitutionId) return groups;
        return groups.filter((g) => {
            const instId = g.educational_institution_id || g.educational_institution?.id || g.education?.educational_institution_id;
            return Number(instId) === Number(selectedInstitutionId);
        });
    }, [groups, selectedInstitutionId]);

    const currentGroup = useMemo(() => {
        if (selectedGroupId) {
            return filteredGroups.find(g => Number(g.id) === Number(selectedGroupId)) || filteredGroups[0] || null;
        }
        return filteredGroups[0] || null;
    }, [filteredGroups, selectedGroupId]);

    // ═══════════════════════════════════════════════════════════
    // MODE PRESENSI: HARIAN vs MINGGUAN (KAMIS) vs RENTANG HARI
    // ═══════════════════════════════════════════════════════════
    const [entryMode, setEntryMode] = useState('daily'); // 'daily' | 'weekly' | 'range'

    // Parameter Tanggal (Default otomatis mengikuti tanggal HARI INI)
    const todayStr = useMemo(() => getTodayDateString(), []);
    const initialWeek = useMemo(() => getPesantrenWeekRange(), []);

    const [singleDate, setSingleDate] = useState(todayStr); // Mengikuti tanggal sekarang
    const [rangeStartDate, setRangeStartDate] = useState(initialWeek.startDate); // Sabtu pekan ini
    const [rangeEndDate, setRangeEndDate] = useState(initialWeek.endDate); // Kamis pekan ini

    // Saat beralih ke mode mingguan, otomatis set rentang Sabtu s.d Kamis pekan berjalan
    const handleSetWeeklyMode = () => {
        setEntryMode('weekly');
        const week = getPesantrenWeekRange(singleDate ? new Date(singleDate + 'T00:00:00') : new Date());
        setRangeStartDate(week.startDate);
        setRangeEndDate(week.endDate);
    };

    // Effective date range untuk query range
    const effectiveStartDate = entryMode === 'daily' ? singleDate : rangeStartDate;
    const effectiveEndDate   = entryMode === 'daily' ? singleDate : rangeEndDate;

    // Fetch Range Grid dari Backend (Mencakup 1 hari, rentang hari berurutan, atau 1 pekan penuh)
    const { 
        data: rangeGridData, 
        isLoading: isLoadingRange,
        isFetching: isFetchingRange,
        refetch: refetchRangeGrid 
    } = useGetRangeGridQuery(
        currentGroup?.id ? {
            class_group_id: currentGroup.id,
            start_date: effectiveStartDate,
            end_date: effectiveEndDate,
            ...(selectedYearId && { academic_year_id: selectedYearId }),
            ...(selectedQuarterId && { academic_quarter_id: selectedQuarterId }),
        } : undefined,
        { skip: !currentGroup?.id || !effectiveStartDate || !effectiveEndDate }
    );
    const rangeData = rangeGridData?.data;
    const daysList = rangeData?.days || [];

    // Active Day Index untuk Day Stepper Tabs
    const [activeDayIndex, setActiveDayIndex] = useState(0);

    // Otomatis arahkan activeDayIndex ke hari ini (atau singleDate) saat daysList berganti/dimuat
    useEffect(() => {
        if (daysList.length > 0) {
            const targetDate = singleDate || todayStr;
            const targetIdx = daysList.findIndex(d => d.date === targetDate);
            if (targetIdx !== -1) {
                setActiveDayIndex(targetIdx);
            } else if (activeDayIndex >= daysList.length) {
                setActiveDayIndex(0);
            }
        }
    }, [daysList, singleDate, todayStr]);

    // ═══════════════════════════════════════════════════════════
    // LOCAL MULTI-DAY STATE: { [dateStr]: [ { student_id, name, nis, attendances: { [order]: { schedule_id, status } } } ] }
    // ═══════════════════════════════════════════════════════════
    const [multiDayState, setMultiDayState] = useState({});
    const [multiDayNotes, setMultiDayNotes] = useState({}); // { [dateStr]: { [student_id]: notes } }

    // Sinkronisasi data saat API selesai memuat
    useEffect(() => {
        if (daysList && daysList.length > 0) {
            const newState = {};
            const newNotes = {};

            daysList.forEach(day => {
                const dateKey = day.date;
                const rows = day.students.map(st => {
                    const atts = {};
                    day.hours.forEach(h => {
                        const existingAtt = st.attendances?.[h.order];
                        atts[h.order] = {
                            schedule_id: h.schedule_id,
                            study_id: h.study_id,
                            status: existingAtt?.status || 'hadir', // DEFAULT 100% HADIR
                        };
                    });
                    return {
                        student_id: st.student_id,
                        name: st.name,
                        nis: st.nis,
                        attendances: atts
                    };
                });
                newState[dateKey] = rows;

                const dayNotes = {};
                day.students.forEach(st => {
                    day.hours.forEach(h => {
                        const existingAtt = st.attendances?.[h.order];
                        if (existingAtt?.notes) {
                            dayNotes[st.student_id] = existingAtt.notes;
                        }
                    });
                });
                newNotes[dateKey] = dayNotes;
            });

            setMultiDayState(newState);
            setMultiDayNotes(newNotes);
        }
    }, [rangeData]);

    // Current Day Object & Rows
    const currentDayObj = daysList[activeDayIndex] || daysList[0];
    const currentDayDate = currentDayObj?.date || effectiveStartDate;
    const currentDayRows = multiDayState[currentDayDate] || [];
    const currentDayNotes = multiDayNotes[currentDayDate] || {};
    const hasAnyScheduledHours = daysList.some((d) => (d.hours?.length || 0) > 0);
    const hasCurrentDayHours = (currentDayObj?.hours?.length || 0) > 0;

    // Ubah status kehadiran santri di jam tertentu pada hari aktif
    const handleSetStatus = (studentId, hourOrder, newStatus) => {
        setMultiDayState(prev => {
            const dayRows = prev[currentDayDate] || [];
            const updatedRows = dayRows.map(row => {
                if (row.student_id === studentId) {
                    return {
                        ...row,
                        attendances: {
                            ...row.attendances,
                            [hourOrder]: {
                                ...row.attendances[hourOrder],
                                status: newStatus
                            }
                        }
                    };
                }
                return row;
            });
            return { ...prev, [currentDayDate]: updatedRows };
        });
    };

    // Aksi Cepat Baris: Set Semua Jam Santri Ini di Hari Aktif (Hadir / Sakit / Izin / Alpa)
    const handleSetAllHoursForStudent = (studentId, status) => {
        setMultiDayState(prev => {
            const dayRows = prev[currentDayDate] || [];
            const updatedRows = dayRows.map(row => {
                if (row.student_id === studentId) {
                    const updatedAtts = {};
                    Object.keys(row.attendances).forEach(order => {
                        updatedAtts[order] = {
                            ...row.attendances[order],
                            status: status
                        };
                    });
                    return { ...row, attendances: updatedAtts };
                }
                return row;
            });
            return { ...prev, [currentDayDate]: updatedRows };
        });
    };

    // Aksi Cepat Global: Set Semua Santri & Semua Jam di Hari Aktif ke "Hadir"
    const handleSetAllStudentsHadir = () => {
        setMultiDayState(prev => {
            const dayRows = prev[currentDayDate] || [];
            const updatedRows = dayRows.map(row => {
                const updatedAtts = {};
                Object.keys(row.attendances).forEach(order => {
                    updatedAtts[order] = {
                        ...row.attendances[order],
                        status: 'hadir'
                    };
                });
                return { ...row, attendances: updatedAtts };
            });
            return { ...prev, [currentDayDate]: updatedRows };
        });
        toast.info(`Seluruh santri di hari ${currentDayObj?.day_name} diatur menjadi HADIR`);
    };

    // ═══════════════════════════════════════════════════════════
    // FITUR AKSELERASI: "TERAPKAN IZIN / SAKIT RENTANG HARI"
    // ═══════════════════════════════════════════════════════════
    const [ruleModalOpen, setRuleModalOpen] = useState(false);
    const [ruleStudentId, setRuleStudentId] = useState('');
    const [ruleStatus, setRuleStatus] = useState('izin'); // 'izin' | 'sakit' | 'alpa'
    const [ruleScope, setRuleScope] = useState('fullday'); // 'fullday' | 'selected_hours'
    const [ruleSelectedHours, setRuleSelectedHours] = useState([1, 2]); // Array jam tertentu
    const [ruleSelectedDays, setRuleSelectedDays] = useState([]); // Array tanggal yang dicentang
    const [ruleNotes, setRuleNotes] = useState('');

    // Daftar jam pelajaran unik dalam rentang hari terpilih (untuk modal aturan izin/sakit/alpa)
    const availableRuleHours = useMemo(() => {
        const map = new Map();
        daysList.forEach((d) => {
            (d.hours || []).forEach((h) => {
                if (!map.has(h.order)) {
                    map.set(h.order, h.hour_name || `Jam ${h.order}`);
                }
            });
        });
        if (map.size === 0) {
            return [];
        }
        return Array.from(map.entries())
            .sort((a, b) => a[0] - b[0])
            .map(([order, name]) => ({ order, name }));
    }, [daysList]);

    // Buka modal rule
    const handleOpenRuleModal = () => {
        if (!currentDayRows || currentDayRows.length === 0) {
            toast.error('Data santri belum termuat');
            return;
        }
        setRuleStudentId(currentDayRows[0]?.student_id || '');
        // Default: seluruh hari dalam rentang terpilih
        setRuleSelectedDays(daysList.map(d => d.date));
        setRuleModalOpen(true);
    };

    // Terapkan Rule ke Multi-Day State
    const handleApplyRule = (e) => {
        e.preventDefault();
        if (!ruleStudentId) {
            toast.error('Pilih santri terlebih dahulu');
            return;
        }
        if (ruleSelectedDays.length === 0) {
            toast.error('Pilih minimal satu hari dalam rentang');
            return;
        }

        setMultiDayState(prev => {
            const copy = { ...prev };

            ruleSelectedDays.forEach(dateKey => {
                const dayRows = copy[dateKey] || [];
                copy[dateKey] = dayRows.map(row => {
                    if (row.student_id === Number(ruleStudentId)) {
                        const updatedAtts = { ...row.attendances };
                        Object.keys(updatedAtts).forEach(order => {
                            const orderNum = Number(order);
                            let shouldApply = false;
                            if (ruleScope === 'fullday') {
                                shouldApply = true;
                            } else {
                                shouldApply = ruleSelectedHours.includes(orderNum);
                            }

                            if (shouldApply) {
                                updatedAtts[order] = {
                                    ...updatedAtts[order],
                                    status: ruleStatus
                                };
                            }
                        });
                        return { ...row, attendances: updatedAtts };
                    }
                    return row;
                });
            });

            return copy;
        });

        // Set catatan
        if (ruleNotes) {
            setMultiDayNotes(prev => {
                const copy = { ...prev };
                ruleSelectedDays.forEach(dateKey => {
                    copy[dateKey] = {
                        ...(copy[dateKey] || {}),
                        [ruleStudentId]: ruleNotes
                    };
                });
                return copy;
            });
        }

        toast.success(`Status ${ruleStatus.toUpperCase()} berhasil diterapkan ke ${ruleSelectedDays.length} hari!`);
        setRuleModalOpen(false);
    };

    // ═══════════════════════════════════════════════════════════
    // SIMPAN GRID PRESENSI (SERENTAK UNTUK SELURUH HARI)
    // ═══════════════════════════════════════════════════════════
    const [saveMultiDayGrid, { isLoading: isSavingMultiDay }] = useSaveMultiDayGridMutation();

    const handleSaveAllDays = async () => {
        if (!hasAnyScheduledHours) {
            toast.error('Tidak ada jadwal pelajaran aktif/diterbitkan pada tanggal yang dipilih.');
            return;
        }
        try {
            const payloadDays = daysList.map(day => {
                const dateKey = day.date;
                const rows = multiDayState[dateKey] || [];
                const notes = multiDayNotes[dateKey] || {};

                return {
                    date: dateKey,
                    grid: rows.map(r => {
                        const attsWithNotes = {};
                        Object.keys(r.attendances).forEach(order => {
                            attsWithNotes[order] = {
                                ...r.attendances[order],
                                notes: notes[r.student_id] || null
                            };
                        });
                        return {
                            student_id: r.student_id,
                            attendances: attsWithNotes
                        };
                    })
                };
            });

            const res = await saveMultiDayGrid({
                class_group_id: currentGroup.id,
                days: payloadDays
            }).unwrap();

            toast.success(res.message || 'Presensi berhasil disimpan ke seluruh hari dan jam!');
            refetchRangeGrid();
            refetchSheet();
        } catch (err) {
            toast.error(err?.data?.message || 'Gagal menyimpan presensi');
        }
    };

    // ═══════════════════════════════════════════════════════════
    // TAB 2: LEMBAR PRESENSI MATRIKS AKUMULASI P1 - P16
    // ═══════════════════════════════════════════════════════════
    const { data: studiesData } = useGetStudiesQuery();
    const studies = studiesData?.data || [];
    const [selectedStudyId, setSelectedStudyId] = useState('');

    const { 
        data: sheetData, 
        isLoading: isLoadingSheet, 
        refetch: refetchSheet 
    } = useGetAttendanceSheetQuery(
        currentGroup?.id ? {
            class_group_id: currentGroup.id,
            study_id: selectedStudyId || undefined,
            ...(selectedYearId && { academic_year_id: selectedYearId }),
            ...(selectedQuarterId && { academic_quarter_id: selectedQuarterId }),
        } : undefined,
        { skip: !currentGroup?.id }
    );
    const sheet = sheetData?.data;

    // Modal Pertemuan Tunggal
    const [singleMeetingModal, setSingleMeetingModal] = useState(null);
    const [singlePresencesMap, setSinglePresencesMap] = useState({});
    const [updatePresences, { isLoading: isSubmittingSingle }] = useUpdatePresencesMutation();

    const handleOpenMeetingModal = (meeting) => {
        setSingleMeetingModal(meeting);
        const map = {};
        if (sheet?.students) {
            sheet.students.forEach(st => {
                const att = st.attendances?.[meeting.meeting_number];
                map[st.student_id] = {
                    status: att?.status && att.status !== '-' ? att.status : 'hadir',
                    notes: att?.notes || ''
                };
            });
        }
        setSinglePresencesMap(map);
    };

    const handleSaveSingleMeeting = async (e) => {
        e.preventDefault();
        try {
            const payload = Object.keys(singlePresencesMap).map(sId => ({
                student_id: Number(sId),
                status: singlePresencesMap[sId]?.status || 'hadir',
                notes: singlePresencesMap[sId]?.notes || null
            }));

            if (singleMeetingModal?.journal_id) {
                await updatePresences({
                    journal_id: singleMeetingModal.journal_id,
                    presences: payload
                }).unwrap();
                toast.success(`Presensi Pertemuan Ke-${singleMeetingModal.meeting_number} berhasil diperbarui!`);
            }
            setSingleMeetingModal(null);
            refetchSheet();
            refetchRangeGrid();
        } catch (err) {
            toast.error(err?.data?.message || 'Gagal menyimpan presensi');
        }
    };

    // Hitung ringkasan status santri di hari aktif
    const dayStats = useMemo(() => {
        let fullPresent = 0;
        let partialAbsent = 0;

        currentDayRows.forEach(row => {
            const statuses = Object.values(row.attendances).map(a => a.status);
            const allHadir = statuses.every(s => s === 'hadir');
            if (allHadir) {
                fullPresent++;
            } else {
                partialAbsent++;
            }
        });

        return { fullPresent, partialAbsent, total: currentDayRows.length };
    }, [currentDayRows]);

    return (
        <div className="space-y-6">
            {/* ═══════════════════════════════════════════════════════════
                HEADER UTAMA: IDENTITAS ROMBEL & NAVIGASI TAB UTAMA
                ═══════════════════════════════════════════════════════════ */}
            <div className="bg-white border border-slate-200 rounded-md p-4 shadow-xs space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1">
                        <div className="flex items-center gap-2">
                            <span className="px-2.5 py-0.5 rounded text-xs font-bold bg-[#093c30] text-emerald-100 flex items-center gap-1.5">
                                <ShieldCheck className="w-3.5 h-3.5" /> Sistem Presensi & Jurnal Terpadu
                            </span>
                            <span className="px-2 py-0.5 rounded text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Default: 100% Selalu Hadir
                            </span>
                        </div>
                        <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                            Presensi Jam Pelajaran & Lembar Akumulasi
                        </h1>
                        <p className="text-xs text-slate-500">
                            Pencatatan presensi terintegrasi jam pelajaran: Harian, Rekap Akhir Pekan (Kamis), atau Rentang Hari Berurutan.
                        </p>
                    </div>

                    {/* Mode Navigation Tabs & Print Action */}
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center p-1 bg-slate-100 rounded-md border border-slate-200 shrink-0">
                            {canEditPresensi && (
                            <button
                                type="button"
                                onClick={() => setActiveTab('attendance_form')}
                                className={`px-3.5 py-1.5 text-xs font-bold rounded transition flex items-center gap-1.5 ${
                                    activeTab === 'attendance_form'
                                        ? 'bg-[#0b57d0] text-white shadow-xs'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                <Clock className={`w-3.5 h-3.5 ${activeTab === 'attendance_form' ? 'text-blue-200' : 'text-slate-500'}`} />
                                Formulir Absen (Per Jam)
                            </button>
                            )}
                            <button
                                type="button"
                                onClick={() => setActiveTab('matrix_sheet')}
                                className={`px-3.5 py-1.5 text-xs font-bold rounded transition flex items-center gap-1.5 ${
                                    activeTab === 'matrix_sheet'
                                        ? 'bg-[#0b57d0] text-white shadow-xs'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                <FileText className={`w-3.5 h-3.5 ${activeTab === 'matrix_sheet' ? 'text-blue-200' : 'text-slate-500'}`} />
                                Lembar Matriks (P1 - P16)
                            </button>
                        </div>

                        {(canPrintPresensi || canEditPresensi) && (
                        <ActionDropdown
                            label="Aksi Presensi"
                            icon={Layers}
                            variant="primary"
                            items={[
                                canPrintPresensi ? {
                                    id: 'print_attendance',
                                    label: 'Cetak Lembar Presensi (PDF)',
                                    description: 'Unduh dokumen presensi resmi (harian / sepekan penuh)',
                                    icon: Printer,
                                    iconColor: 'text-emerald-700',
                                    onClick: () => setPrintModalOpen(true),
                                } : null,
                                canEditPresensi ? {
                                    id: 'save_attendance',
                                    label: entryMode === 'weekly' 
                                        ? 'Simpan Presensi Sepekan' 
                                        : entryMode === 'range' 
                                            ? `Simpan ${daysList.length} Hari Sekaligus` 
                                            : 'Simpan Presensi Hari Ini',
                                    description: 'Simpan seluruh entri status kehadiran santri',
                                    icon: Save,
                                    iconColor: 'text-emerald-700',
                                    onClick: handleSaveAllDays,
                                    disabled: isSavingMultiDay,
                                } : null,
                                canEditPresensi ? {
                                    id: 'set_all_hadir',
                                    label: 'Setel Semua Hadir (100%)',
                                    description: 'Tandai seluruh santri di hari aktif dengan status Hadir',
                                    icon: CheckCheck,
                                    iconColor: 'text-teal-600',
                                    dividerBefore: canPrintPresensi,
                                    onClick: handleSetAllStudentsHadir,
                                } : null,
                                canEditPresensi && entryMode !== 'daily' ? {
                                    id: 'rule_leave',
                                    label: 'Terapkan Izin Berhari-hari',
                                    description: 'Catat santri izin atau sakit beberapa hari sekaligus',
                                    icon: Plus,
                                    iconColor: 'text-amber-600',
                                    onClick: handleOpenRuleModal,
                                } : null,
                            ].filter(Boolean)}
                        />
                        )}
                    </div>
                </div>

                {/* Filter Global: Jenjang Pendidikan, Rombel, Wali Kelas, Semester */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-100">
                    <div>
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">
                            Jenjang Pendidikan
                        </label>
                        <select
                            value={selectedInstitutionId}
                            onChange={(e) => {
                                setSelectedInstitutionId(e.target.value);
                                setSelectedGroupId('');
                            }}
                            className="w-full px-3 py-1.5 text-xs font-bold border border-slate-300 rounded bg-white text-slate-900"
                        >
                            <option value="">Semua Jenjang Pendidikan</option>
                            {institutions.map((inst) => (
                                <option key={inst.id} value={inst.id}>
                                    {inst.name || inst.institution_name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">
                            Pilih Kelas & Rombel
                        </label>
                        <select
                            value={currentGroup?.id || ''}
                            onChange={(e) => setSelectedGroupId(e.target.value)}
                            disabled={filteredGroups.length === 0}
                            className="w-full px-3 py-1.5 text-xs font-bold border border-slate-300 rounded bg-white text-slate-900 disabled:bg-slate-100 disabled:text-slate-400"
                        >
                            {filteredGroups.length === 0 ? (
                                <option value="">-- Tidak ada rombel pada jenjang ini --</option>
                            ) : (
                                filteredGroups.map((g) => (
                                    <option key={g.id} value={g.id}>
                                        {g.name} &bull; {g.program?.name || g.educational_institution?.program?.name || '-'} ({g.educational_institution?.short_name || g.educational_institution?.name || g.education?.name || '-'} - {g.education_class?.name || '-'})
                                    </option>
                                ))
                            )}
                        </select>
                    </div>

                    <div>
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">
                            Wali Kelas & Ruang
                        </label>
                        <div className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded text-slate-700 flex items-center justify-between">
                            <span className="font-semibold truncate">
                                {currentGroup?.homeroom_teacher?.name || 'Ust. Ahmad Zaki'}
                            </span>
                            <span className="font-mono text-slate-400">
                                {currentGroup?.classroom?.name || 'R-01'}
                            </span>
                        </div>
                    </div>

                    <div>
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">
                            Tahun Ajaran & Triwulan
                        </label>
                        <div className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded text-slate-700 font-mono font-semibold">
                            {currentGroup?.academic_year?.name || '1446/1447 H'} &bull; Triwulan IV (Syawal - Dzulhijjah)
                        </div>
                    </div>
                </div>
            </div>

            {/* ═══════════════════════════════════════════════════════════
                TAB 1: FORMULIR PRESENSI (HARIAN, MINGGUAN KAMIS, RENTANG HARI)
                ═══════════════════════════════════════════════════════════ */}
            {activeTab === 'attendance_form' && (
                <div className="space-y-4">
                    {/* Control Bar: Pilihan Mode (Harian, Mingguan Akhir Pekan, Rentang Hari) */}
                    <div className="bg-white border border-slate-200 rounded-md p-4 shadow-xs space-y-4">
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                            {/* Radio Switcher 3 Mode */}
                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setEntryMode('daily')}
                                    className={`px-3 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-1.5 ${
                                        entryMode === 'daily'
                                            ? 'bg-[#0b57d0] text-white shadow-xs'
                                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                    }`}
                                >
                                    <Clock className="w-3.5 h-3.5" />
                                    Presensi Harian (1 Hari)
                                </button>

                                <button
                                    type="button"
                                    onClick={handleSetWeeklyMode}
                                    className={`px-3 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-1.5 ${
                                        entryMode === 'weekly'
                                            ? 'bg-[#0b57d0] text-white shadow-xs'
                                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                    }`}
                                    title="Rekap sepekan penuh (Sabtu s.d. Kamis) di akhir pekan"
                                >
                                    <CalendarDays className={`w-3.5 h-3.5 ${entryMode === 'weekly' ? 'text-blue-200' : 'text-slate-500'}`} />
                                    Rekap Akhir Pekan (Kamis / Sepekan)
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setEntryMode('range')}
                                    className={`px-3 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-1.5 ${
                                        entryMode === 'range'
                                            ? 'bg-[#0b57d0] text-white shadow-xs'
                                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                    }`}
                                    title="Pilih rentang hari yang berdekatan/berurutan"
                                >
                                    <CalendarRange className="w-3.5 h-3.5" />
                                    Rentang Hari Berurutan
                                </button>
                            </div>

                            {/* Tombol Aksi Cepat & Simpan (hanya aktif jika sudah ada jadwal terbit) */}
                            {hasAnyScheduledHours && (
                                <div className="flex items-center gap-2 shrink-0">
                                    <ActionDropdown
                                        label="Aksi Cepat"
                                        icon={Sparkles}
                                        variant="secondary"
                                        items={[
                                            hasCurrentDayHours ? {
                                                id: 'quick_all_hadir',
                                                label: 'Hadir Semua Hari Ini',
                                                description: 'Setel status seluruh santri hari ini menjadi Hadir',
                                                icon: CheckCheck,
                                                iconColor: 'text-emerald-600',
                                                onClick: handleSetAllStudentsHadir,
                                            } : null,
                                            entryMode !== 'daily' ? {
                                                id: 'quick_rule_leave',
                                                label: 'Terapkan Izin Berhari-hari',
                                                description: 'Catat santri izin/sakit beberapa hari sekaligus',
                                                icon: Plus,
                                                iconColor: 'text-amber-600',
                                                onClick: handleOpenRuleModal,
                                            } : null,
                                            {
                                                id: 'quick_print_pdf',
                                                label: 'Cetak Lembar Presensi (PDF)',
                                                description: 'Download formulir harian atau rekap pekan',
                                                icon: Printer,
                                                iconColor: 'text-slate-700',
                                                dividerBefore: true,
                                                onClick: () => setPrintModalOpen(true),
                                            },
                                        ].filter(Boolean)}
                                    />

                                    <button
                                        type="button"
                                        onClick={handleSaveAllDays}
                                        disabled={isSavingMultiDay}
                                        className="px-4 py-2 bg-[#0b57d0] hover:bg-[#0842a0] text-white text-xs font-bold rounded shadow-xs transition flex items-center gap-1.5"
                                    >
                                        <Save className="w-4 h-4 text-blue-200" />
                                        {isSavingMultiDay 
                                            ? 'Menyimpan...' 
                                            : entryMode === 'weekly' 
                                                ? 'Simpan Presensi Sepekan (Kamis)'
                                                : entryMode === 'range'
                                                    ? `Simpan ${daysList.length} Hari Sekaligus`
                                                    : 'Simpan Presensi Hari Ini'
                                        }
                                    </button>
                                </div>
                            )}
                        </div>

                        {/* Input Pemilihan Tanggal / Rentang */}
                        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-4 text-xs">
                            {entryMode === 'daily' ? (
                                <div className="flex items-center gap-2.5">
                                    <span className="font-semibold text-slate-600">Tanggal Absen:</span>
                                    <input
                                        type="date"
                                        value={singleDate}
                                        onChange={(e) => setSingleDate(e.target.value)}
                                        className="px-3 py-1.5 border border-slate-300 rounded font-bold text-slate-900 bg-white"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setSingleDate(todayStr)}
                                        className={`px-2.5 py-1 text-xs rounded border transition flex items-center gap-1 ${
                                            singleDate === todayStr 
                                                ? 'bg-emerald-50 text-emerald-800 border-emerald-300 font-bold' 
                                                : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300 font-medium'
                                        }`}
                                        title="Kembali ke tanggal hari ini"
                                    >
                                        <Clock className="w-3 h-3 text-emerald-600" />
                                        Hari Ini
                                    </button>
                                    <span className="px-2.5 py-1 rounded bg-[#0b57d0] text-white font-bold">
                                        Hari {currentDayObj?.day_name || getDayNameFromDate(singleDate) || 'Hari Ini'}
                                    </span>
                                </div>
                            ) : entryMode === 'weekly' ? (
                                <div className="flex flex-wrap items-center gap-2 text-xs">
                                    <span className="px-2.5 py-1 rounded bg-emerald-100 text-emerald-900 font-bold border border-emerald-300">
                                        Rekap Akhir Pekan (Hari Kamis)
                                    </span>
                                    <span className="text-slate-600">
                                        Memproses KBM Sepekan: <b>Sabtu ({rangeStartDate})</b> s.d. <b>Kamis ({rangeEndDate})</b>
                                    </span>
                                    <span className="text-slate-400">&bull;</span>
                                    <span className="text-slate-500">
                                        Total: <b>{daysList.length} Hari Belajar</b> ({daysList.reduce((acc, d) => acc + (d.hours_count || 0), 0)} Jam Pelajaran)
                                    </span>
                                </div>
                            ) : (
                                <div className="flex flex-wrap items-center gap-3">
                                    <span className="font-semibold text-slate-600">Pilih Rentang Hari Berurutan:</span>
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="date"
                                            value={rangeStartDate}
                                            onChange={(e) => setRangeStartDate(e.target.value)}
                                            className="px-2.5 py-1.5 border border-slate-300 rounded font-bold text-slate-900 bg-white"
                                        />
                                        <span className="text-slate-400 font-bold">s.d.</span>
                                        <input
                                            type="date"
                                            value={rangeEndDate}
                                            onChange={(e) => setRangeEndDate(e.target.value)}
                                            className="px-2.5 py-1.5 border border-slate-300 rounded font-bold text-slate-900 bg-white"
                                        />
                                    </div>
                                    <span className="text-slate-500">
                                        (Terpilih <b>{daysList.length} Hari Berurutan</b>)
                                    </span>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* ═══════════════════════════════════════════════════════════
                        DAY STEPPER TABS: DERETAN TAB HARI BERURUTAN
                        ═══════════════════════════════════════════════════════════ */}
                    {daysList.length > 1 && (
                        <div className="bg-slate-100 border border-slate-200 rounded-md p-1.5 flex items-center gap-1 overflow-x-auto shadow-2xs">
                            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider px-2 shrink-0">
                                Pilih Hari:
                            </span>
                            {daysList.map((d, idx) => {
                                const isActive = idx === activeDayIndex;
                                const dateRows = multiDayState[d.date] || [];
                                // Hitung apakah ada santri tidak hadir di hari ini
                                let hasAbsent = false;
                                dateRows.forEach(r => {
                                    if (Object.values(r.attendances).some(a => a.status !== 'hadir')) {
                                        hasAbsent = true;
                                    }
                                });

                                return (
                                    <button
                                        key={d.date}
                                        type="button"
                                        onClick={() => setActiveDayIndex(idx)}
                                        className={`px-3 py-1.5 rounded text-xs font-bold transition flex items-center gap-2 shrink-0 ${
                                            isActive
                                                ? 'bg-[#0b57d0] text-white shadow-xs'
                                                : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
                                        }`}
                                    >
                                        <Calendar className={`w-3.5 h-3.5 ${isActive ? 'text-blue-200' : 'text-slate-400'}`} />
                                        <span>{idx + 1}. {d.day_name}</span>
                                        <span className={`text-[10px] font-mono ${isActive ? 'text-blue-100' : 'text-slate-400'}`}>
                                            ({d.date.substring(5)})
                                        </span>
                                        {d.date === todayStr && (
                                            <span className={`text-[9px] px-1.5 py-0.2 rounded font-bold ${isActive ? 'bg-white/20 text-white' : 'bg-blue-50 text-[#0b57d0] border border-blue-200'}`}>
                                                Hari Ini
                                            </span>
                                        )}
                                        {(d.hours?.length || 0) === 0 ? (
                                            <span className="w-1.5 h-1.5 rounded-full bg-slate-300" title="Belum ada jadwal aktif" />
                                        ) : hasAbsent ? (
                                            <span className="w-2 h-2 rounded-full bg-amber-400" title="Ada catatan ketidakhadiran di hari ini" />
                                        ) : (
                                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400/80" title="Semua santri hadir" />
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    {isLoadingRange ? (
                        <div className="bg-white border border-slate-200 rounded-md p-8 text-center text-xs text-slate-500">
                            Memuat susunan jadwal &amp; daftar presensi santri...
                        </div>
                    ) : !hasCurrentDayHours ? (
                        <div className="bg-white border border-slate-200 rounded-md shadow-xs overflow-hidden">
                            <div className="p-8 text-center space-y-2.5">
                                <div className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-amber-50 border border-amber-200 text-amber-600 mx-auto">
                                    <AlertTriangle className="w-5 h-5" />
                                </div>
                                <h3 className="text-sm font-bold text-slate-800">
                                    Belum Ada Jadwal Aktif / Diterbitkan ({currentDayObj?.day_name || getDayNameFromDate(currentDayDate)} &bull; {currentDayDate})
                                </h3>
                                <p className="text-xs text-slate-500 max-w-lg mx-auto leading-relaxed">
                                    Tabel presensi hanya terbentuk apabila jadwal pelajaran untuk kelas <b>{currentGroup?.name || '-'}</b> pada tanggal tersebut sudah dibuat dan berstatus <b>Aktif / Berlaku</b> di menu <b>Jadwal Pelajaran (KBM)</b>.
                                </p>
                            </div>

                            {daysList.length > 1 && (
                                <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            disabled={activeDayIndex === 0}
                                            onClick={() => setActiveDayIndex(prev => Math.max(0, prev - 1))}
                                            className="px-3 py-1.5 bg-white border border-slate-300 text-slate-700 text-xs font-semibold rounded hover:bg-slate-50 disabled:opacity-40 flex items-center gap-1"
                                        >
                                            <ChevronLeft className="w-4 h-4" /> Hari Sebelumnya
                                        </button>
                                        <button
                                            type="button"
                                            disabled={activeDayIndex === daysList.length - 1}
                                            onClick={() => setActiveDayIndex(prev => Math.min(daysList.length - 1, prev + 1))}
                                            className="px-3 py-1.5 bg-white border border-slate-300 text-slate-700 text-xs font-semibold rounded hover:bg-slate-50 disabled:opacity-40 flex items-center gap-1"
                                        >
                                            Hari Berikutnya <ChevronRight className="w-4 h-4" />
                                        </button>
                                    </div>
                                    {hasAnyScheduledHours && (
                                        <button
                                            type="button"
                                            onClick={handleSaveAllDays}
                                            disabled={isSavingMultiDay}
                                            className="px-4 py-2 bg-[#0b57d0] hover:bg-[#0842a0] text-white text-xs font-bold rounded shadow-xs transition flex items-center gap-2"
                                        >
                                            <Save className="w-4 h-4 text-blue-200" />
                                            {isSavingMultiDay
                                                ? 'Menyimpan...'
                                                : entryMode === 'weekly'
                                                    ? 'Simpan Presensi Sepekan (Sabtu s.d. Kamis)'
                                                    : `Simpan ${daysList.length} Hari Sekaligus`}
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>
                    ) : (
                        <>
                            {/* Ringkasan Susunan Jam Pelajaran Hari Aktif */}
                            <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
                                <div className="flex items-center justify-between mb-2">
                                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                                        <Clock className="w-3.5 h-3.5 text-[#093c30]" />
                                        Susunan Jam Pelajaran Hari {currentDayObj?.day_name} &bull; {currentDayObj?.date} ({currentDayObj?.hours?.length ?? 0} Jam KBM)
                                    </span>
                            <span className="text-[11px] text-slate-500 font-medium">
                                Posisi mapel disesuaikan dengan jadwal resmi pada hari ini
                            </span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                            {currentDayObj?.hours?.map(h => (
                                <div key={h.schedule_id} className="bg-white border border-slate-200 rounded p-2 shadow-2xs space-y-0.5">
                                    <div className="flex items-center justify-between gap-1.5">
                                        <span
                                            className="px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-[#093c30] text-emerald-100 truncate"
                                            title={h.hour_name || `Jam ${h.order}`}
                                        >
                                            {h.hour_name || `Jam ${h.order}`}
                                        </span>
                                        <span className="text-[10px] text-slate-400 font-mono shrink-0">
                                            {h.time}
                                        </span>
                                    </div>
                                    <p className="text-xs font-bold text-slate-900 truncate" title={h.study_name}>
                                        {h.study_name}
                                    </p>
                                    <p className="text-[10px] text-slate-500 truncate" title={h.teacher_name}>
                                        {h.teacher_name}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* ═══════════════════════════════════════════════════════════
                        TABEL GRID PENGISIAN ABSEN (SANTRI X JAM PELAJARAN DI HARI AKTIF)
                        ═══════════════════════════════════════════════════════════ */}
                    <div className="bg-white border border-slate-200 rounded-md shadow-xs overflow-hidden">
                        <div className="p-3 bg-slate-50/80 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2">
                                <span className="font-bold text-slate-900">
                                    Daftar Santri & Status Kehadiran Hari {currentDayObj?.day_name}
                                </span>
                                <span className="text-slate-400">&bull;</span>
                                <span className="text-emerald-700 font-semibold">
                                    Hadir Penuh: {dayStats.fullPresent}
                                </span>
                                {dayStats.partialAbsent > 0 && (
                                    <>
                                        <span className="text-slate-400">&bull;</span>
                                        <span className="text-amber-700 font-semibold">
                                            Berhalangan Sebagian / Full: {dayStats.partialAbsent}
                                        </span>
                                    </>
                                )}
                            </div>

                            {/* Legend Singkat */}
                            <div className="flex items-center gap-2 text-[11px]">
                                <span className="flex items-center gap-1 font-bold text-emerald-700">
                                    <span className="w-2.5 h-2.5 rounded bg-emerald-600 text-white flex items-center justify-center text-[8px]">H</span> Hadir
                                </span>
                                <span className="flex items-center gap-1 font-bold text-amber-700">
                                    <span className="w-2.5 h-2.5 rounded bg-amber-500 text-white flex items-center justify-center text-[8px]">S</span> Sakit
                                </span>
                                <span className="flex items-center gap-1 font-bold text-blue-700">
                                    <span className="w-2.5 h-2.5 rounded bg-blue-600 text-white flex items-center justify-center text-[8px]">I</span> Izin
                                </span>
                                <span className="flex items-center gap-1 font-bold text-rose-700">
                                    <span className="w-2.5 h-2.5 rounded bg-rose-600 text-white flex items-center justify-center text-[8px]">A</span> Alpa
                                </span>
                            </div>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-xs">
                                <thead className="bg-[#093c30] text-white">
                                    <tr>
                                        <th className="sticky left-0 z-20 bg-[#093c30] px-3 py-3 text-center w-12 border-r border-[#064e3b]">
                                            No
                                        </th>
                                        <th className="sticky left-12 z-20 bg-[#093c30] px-3 py-3 text-left min-w-[13rem] border-r border-[#064e3b]">
                                            Nama Santri
                                        </th>
                                        <th className="px-2 py-3 text-center min-w-[8rem] border-r border-[#064e3b]">
                                            Set 1 Baris
                                        </th>

                                        {/* Kolom Tiap Jam Pelajaran di Hari Ini */}
                                        {currentDayObj?.hours?.map(h => (
                                            <th key={h.schedule_id} className="px-2 py-2.5 text-center min-w-[8rem] border-r border-[#064e3b] last:border-0">
                                                <div
                                                    className="font-extrabold text-[11px] text-emerald-200 truncate max-w-[8.5rem] mx-auto"
                                                    title={h.hour_name || `Jam ${h.order}`}
                                                >
                                                    {h.hour_name || `Jam ${h.order}`}
                                                </div>
                                                <div className="text-[10px] font-medium text-white truncate max-w-[8.5rem] mx-auto" title={h.study_name}>
                                                    {h.study_name}
                                                </div>
                                                <div className="text-[9px] text-emerald-300/80 font-mono">
                                                    {h.time.split(' - ')[0]}
                                                </div>
                                            </th>
                                        ))}

                                        <th className="px-3 py-3 text-left min-w-[10rem]">
                                            Catatan / Alasan
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {isLoadingRange ? (
                                        <tr>
                                            <td colSpan={10} className="p-8 text-center text-slate-400">
                                                Memuat jadwal dan daftar santri...
                                            </td>
                                        </tr>
                                    ) : currentDayRows.length === 0 ? (
                                        <tr>
                                            <td colSpan={10} className="p-8 text-center text-slate-400 italic">
                                                Tidak ada santri aktif atau jadwal tidak ditemukan pada hari ini.
                                            </td>
                                        </tr>
                                    ) : (
                                        currentDayRows.map((row, idx) => (
                                            <tr key={row.student_id} className={idx % 2 !== 0 ? 'bg-slate-50/40 hover:bg-slate-100/60' : 'bg-white hover:bg-slate-50'}>
                                                <td className="sticky left-0 z-10 bg-inherit px-3 py-2 text-center text-slate-400 font-mono border-r border-slate-200">
                                                    {idx + 1}
                                                </td>
                                                <td className="sticky left-12 z-10 bg-inherit px-3 py-2 border-r border-slate-200">
                                                    <div className="font-extrabold text-slate-900 text-xs">
                                                        {row.name}
                                                    </div>
                                                    <div className="text-[10px] text-slate-400 font-mono">
                                                        NIS: {row.nis}
                                                    </div>
                                                </td>

                                                {/* Tombol Aksi Cepat 1 Baris Santri (Full Day: H, S, I, A) */}
                                                <td className="px-2 py-2 text-center border-r border-slate-200">
                                                    <div className="flex items-center justify-center gap-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleSetAllHoursForStudent(row.student_id, 'hadir')}
                                                            className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200"
                                                            title="Set Hadir untuk seluruh jam santri ini hari ini"
                                                        >
                                                            H
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleSetAllHoursForStudent(row.student_id, 'sakit')}
                                                            className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200"
                                                            title="Set Sakit seharian (Full Day) untuk santri ini"
                                                        >
                                                            S
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleSetAllHoursForStudent(row.student_id, 'izin')}
                                                            className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200"
                                                            title="Set Izin seharian (Full Day) untuk santri ini"
                                                        >
                                                            I
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleSetAllHoursForStudent(row.student_id, 'alpa')}
                                                            className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200"
                                                            title="Set Alpa seharian (Full Day) untuk santri ini"
                                                        >
                                                            A
                                                        </button>
                                                    </div>
                                                </td>

                                                {/* Kolom Pilihan Status Tiap Jam Pelajaran */}
                                                {currentDayObj?.hours?.map(h => {
                                                    const att = row.attendances?.[h.order] || {};
                                                    const status = att.status || 'hadir';

                                                    return (
                                                        <td key={h.schedule_id} className="px-2 py-2 text-center border-r border-slate-100 align-middle">
                                                            <div className="inline-flex rounded-md p-0.5 bg-slate-100 border border-slate-200 shadow-2xs">
                                                                {['hadir', 'sakit', 'izin', 'alpa'].map(st => {
                                                                    const isSelected = status === st;
                                                                    const label = st === 'hadir' ? 'H' : st === 'sakit' ? 'S' : st === 'izin' ? 'I' : 'A';
                                                                    const activeClass = 
                                                                        st === 'hadir' ? 'bg-emerald-600 text-white font-extrabold shadow-xs' :
                                                                        st === 'sakit' ? 'bg-amber-500 text-white font-extrabold shadow-xs' :
                                                                        st === 'izin' ? 'bg-blue-600 text-white font-extrabold shadow-xs' :
                                                                        'bg-rose-600 text-white font-extrabold shadow-xs';

                                                                    return (
                                                                        <button
                                                                            key={st}
                                                                            type="button"
                                                                            onClick={() => handleSetStatus(row.student_id, h.order, st)}
                                                                            className={`w-6 h-6 rounded text-[10px] transition-all flex items-center justify-center ${
                                                                                isSelected ? activeClass : 'text-slate-500 hover:text-slate-900'
                                                                            }`}
                                                                            title={`${h.hour_name || `Jam ${h.order}`} (${h.study_name}): ${st}`}
                                                                        >
                                                                            {label}
                                                                        </button>
                                                                    );
                                                                })}
                                                            </div>
                                                        </td>
                                                    );
                                                })}

                                                {/* Input Catatan Santri */}
                                                <td className="px-3 py-2">
                                                    <input
                                                        type="text"
                                                        placeholder="Catatan jika izin / sakit..."
                                                        value={currentDayNotes[row.student_id] || ''}
                                                        onChange={(e) => {
                                                            const val = e.target.value;
                                                            setMultiDayNotes(prev => ({
                                                                ...prev,
                                                                [currentDayDate]: {
                                                                    ...(prev[currentDayDate] || {}),
                                                                    [row.student_id]: val
                                                                }
                                                            }));
                                                        }}
                                                        className="w-full px-2 py-1 text-xs border border-slate-200 rounded bg-white text-slate-800 placeholder:text-slate-300"
                                                    />
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Footer Tabel dengan Navigasi Hari Berikutnya & Tombol Simpan */}
                        <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                                {daysList.length > 1 && (
                                    <>
                                        <button
                                            type="button"
                                            disabled={activeDayIndex === 0}
                                            onClick={() => setActiveDayIndex(prev => Math.max(0, prev - 1))}
                                            className="px-3 py-1.5 bg-white border border-slate-300 text-slate-700 text-xs font-semibold rounded hover:bg-slate-50 disabled:opacity-40 flex items-center gap-1"
                                        >
                                            <ChevronLeft className="w-4 h-4" /> Hari Sebelumnya
                                        </button>
                                        <button
                                            type="button"
                                            disabled={activeDayIndex === daysList.length - 1}
                                            onClick={() => setActiveDayIndex(prev => Math.min(daysList.length - 1, prev + 1))}
                                            className="px-3 py-1.5 bg-white border border-slate-300 text-slate-700 text-xs font-semibold rounded hover:bg-slate-50 disabled:opacity-40 flex items-center gap-1"
                                        >
                                            Hari Berikutnya <ChevronRight className="w-4 h-4" />
                                        </button>
                                    </>
                                )}
                            </div>

                            <button
                                type="button"
                                onClick={handleSaveAllDays}
                                disabled={isSavingMultiDay}
                                className="px-5 py-2.5 bg-[#0b57d0] hover:bg-[#0842a0] text-white text-xs font-bold rounded shadow-xs transition flex items-center justify-center gap-2"
                            >
                                <Save className="w-4 h-4 text-blue-200" />
                                {isSavingMultiDay 
                                    ? 'Menyimpan...' 
                                    : entryMode === 'weekly' 
                                        ? 'Simpan Presensi Sepekan (Sabtu s.d. Kamis)'
                                        : entryMode === 'range'
                                            ? `Simpan ${daysList.length} Hari Sekaligus`
                                            : 'Simpan Presensi Hari Ini'
                                }
                            </button>
                        </div>
                    </div>
                        </>
                    )}
                </div>
            )}

            {/* ═══════════════════════════════════════════════════════════
                TAB 2: LEMBAR PRESENSI MATRIKS AKUMULASI (P1 - P16)
                ═══════════════════════════════════════════════════════════ */}
            {activeTab === 'matrix_sheet' && (
                <div className="space-y-4">
                    {/* Header Lembar Presensi Persis Screenshot 1 */}
                    <div className="bg-white border border-slate-200 rounded-md p-5 shadow-xs">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3 mb-4">
                            <div>
                                <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                                    <FileText className="w-4 h-4 text-emerald-800" /> Detail Lembar Presensi Akumulasi
                                </h2>
                                <p className="text-xs text-slate-500">
                                    Hasil akumulasi dari seluruh pengisian presensi harian per jam pelajaran.
                                </p>
                            </div>

                            <div className="flex items-center gap-2">
                                <select
                                    value={selectedStudyId}
                                    onChange={(e) => setSelectedStudyId(e.target.value)}
                                    className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded bg-white text-slate-800"
                                >
                                    <option value="">Semua Mata Pelajaran (Kajian Terpadu)</option>
                                    {studies.map((s) => (
                                        <option key={s.id} value={s.id}>{s.name} {s.category ? `(${s.category})` : ''}</option>
                                    ))}
                                </select>

                                <ActionDropdown
                                    label="Aksi Lembar"
                                    icon={Layers}
                                    variant="secondary"
                                    size="sm"
                                    items={[
                                        {
                                            id: 'print_matrix_pdf',
                                            label: 'Cetak Lembar Presensi (PDF)',
                                            description: 'Download dokumen rekap presensi resmi santri',
                                            icon: Printer,
                                            iconColor: 'text-emerald-700',
                                            onClick: () => setPrintModalOpen(true),
                                        },
                                        {
                                            id: 'switch_to_form',
                                            label: 'Buka Formulir Jam Pelajaran',
                                            description: 'Input dan edit presensi langsung per jam tatap muka',
                                            icon: Clock,
                                            iconColor: 'text-[#093c30]',
                                            dividerBefore: true,
                                            onClick: () => setActiveTab('attendance_form'),
                                        },
                                    ]}
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-y-3 gap-x-4 text-xs">
                            <div>
                                <span className="text-slate-400 block text-[11px]">Tahun Ajaran</span>
                                <span className="font-bold text-slate-800 font-mono">{sheet?.meta?.academic_year || '1446/1447 H'}</span>
                            </div>
                            <div>
                                <span className="text-slate-400 block text-[11px]">Tingkat Pendidikan</span>
                                <span className="font-bold text-slate-800">{sheet?.meta?.education || 'Wustha'}</span>
                            </div>
                            <div>
                                <span className="text-slate-400 block text-[11px]">Kelas</span>
                                <span className="font-bold text-slate-800">{sheet?.meta?.class_level || 'Kelas 1'}</span>
                            </div>
                            <div>
                                <span className="text-slate-400 block text-[11px]">Rombel</span>
                                <span className="font-bold text-[#093c30] text-[13px]">{sheet?.meta?.class_group || currentGroup?.name}</span>
                            </div>
                            <div>
                                <span className="text-slate-400 block text-[11px]">Mata Pelajaran</span>
                                <span className="font-bold text-slate-800">{sheet?.meta?.study || 'I\'anatut Tholibin'}</span>
                            </div>
                            <div>
                                <span className="text-slate-400 block text-[11px]">Guru Pengampu</span>
                                <span className="font-bold text-slate-800">{sheet?.meta?.teacher || '-'}</span>
                            </div>
                            <div>
                                <span className="text-slate-400 block text-[11px]">Jam Pelajaran</span>
                                <span className="font-mono text-slate-800 font-semibold">{sheet?.meta?.lesson_hour || '-'}</span>
                            </div>
                            <div>
                                <span className="text-slate-400 block text-[11px]">Status Presensi</span>
                                {sheet?.has_schedule === false ? (
                                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">Belum Ada Jadwal</span>
                                ) : (
                                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">Aktif</span>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Matriks P1 s.d P16 Persis Screenshot 1 */}
                    <div className="bg-white border border-slate-200 rounded-md shadow-xs overflow-hidden">
                        <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div>
                                <h3 className="text-sm font-bold text-slate-900 tracking-tight">
                                    Lembar Presensi
                                </h3>
                                <p className="text-[11px] text-slate-500">
                                    Klik tombol pertemuan (<b className="text-emerald-800">P1 s.d P16</b>) untuk melihat atau mengubah presensi pertemuan.
                                </p>
                            </div>

                            <div className="flex items-center gap-3 text-[11px] text-slate-600">
                                <span className="flex items-center gap-1 font-semibold text-emerald-700">
                                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> hadir
                                </span>
                                <span className="flex items-center gap-1 font-semibold text-amber-700">
                                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> sakit
                                </span>
                                <span className="flex items-center gap-1 font-semibold text-blue-700">
                                    <span className="w-2.5 h-2.5 rounded-full bg-blue-500" /> izin
                                </span>
                                <span className="flex items-center gap-1 font-semibold text-rose-700">
                                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> alpa
                                </span>
                            </div>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-xs">
                                <thead className="bg-[#093c30] text-white">
                                    <tr>
                                        <th className="sticky left-0 z-20 bg-[#093c30] px-3.5 py-3 text-left font-bold uppercase tracking-wider w-12 border-r border-[#064e3b]">
                                            No
                                        </th>
                                        <th className="sticky left-12 z-20 bg-[#093c30] px-4 py-3 text-left font-bold uppercase tracking-wider min-w-[14rem] border-r border-[#064e3b]">
                                            Nama Siswa
                                        </th>

                                        {sheet?.meetings?.map((m) => (
                                            <th key={m.meeting_number} className="px-1.5 py-2 text-center min-w-[3.5rem] border-r border-[#064e3b] last:border-0">
                                                <button
                                                    type="button"
                                                    onClick={() => handleOpenMeetingModal(m)}
                                                    className="w-full py-1.5 px-1 rounded font-extrabold text-[11px] bg-emerald-950/60 hover:bg-emerald-600 text-white transition shadow-2xs flex flex-col items-center justify-center group"
                                                    title={`Presensi Pertemuan P${m.meeting_number}`}
                                                >
                                                    <span className="tracking-wider">P {m.meeting_number}</span>
                                                    {m.is_recorded && (
                                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 mt-0.5" />
                                                    )}
                                                </button>
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {isLoadingSheet ? (
                                        <tr>
                                            <td colSpan={18} className="p-8 text-center text-slate-400">
                                                Memuat lembar presensi santri...
                                            </td>
                                        </tr>
                                    ) : !sheet?.students || sheet.students.length === 0 ? (
                                        <tr>
                                            <td colSpan={18} className="p-8 text-center text-slate-500 italic">
                                                {sheet?.has_schedule === false
                                                    ? 'Presensi belum terbentuk karena jadwal pelajaran belum dibuat dan diterbitkan (aktif).'
                                                    : 'Belum ada santri terdaftar di rombel ini.'}
                                            </td>
                                        </tr>
                                    ) : (
                                        sheet.students.map((st, idx) => (
                                            <tr key={st.student_id} className={idx % 2 !== 0 ? 'bg-slate-50/40 hover:bg-slate-100/60' : 'bg-white hover:bg-slate-50'}>
                                                <td className="sticky left-0 z-10 bg-inherit px-3.5 py-2.5 text-slate-500 font-mono border-r border-slate-200 text-center">
                                                    {idx + 1}
                                                </td>
                                                <td className="sticky left-12 z-10 bg-inherit px-4 py-2.5 border-r border-slate-200">
                                                    <div className="font-extrabold text-slate-900 text-xs">
                                                        {st.name}
                                                    </div>
                                                    <div className="text-[10px] text-slate-400 font-mono">
                                                        NIS: {st.nis}
                                                    </div>
                                                </td>

                                                {Array.from({ length: 16 }, (_, i) => i + 1).map((mNum) => {
                                                    const att = st.attendances?.[mNum];
                                                    const status = att?.status || '-';

                                                    return (
                                                        <td key={mNum} className="px-1 py-2 text-center border-r border-slate-100 last:border-0 align-middle">
                                                            {status === 'hadir' && (
                                                                <span className="inline-block text-[11px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                                                                    hadir
                                                                </span>
                                                            )}
                                                            {status === 'sakit' && (
                                                                <span className="inline-block text-[11px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200" title={att?.notes}>
                                                                    sakit
                                                                </span>
                                                            )}
                                                            {status === 'izin' && (
                                                                <span className="inline-block text-[11px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200" title={att?.notes}>
                                                                    izin
                                                                </span>
                                                            )}
                                                            {status === 'alpa' && (
                                                                <span className="inline-block text-[11px] font-bold text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200" title={att?.notes}>
                                                                    alpa
                                                                </span>
                                                            )}
                                                            {status === '-' && (
                                                                <span className="text-slate-300 font-mono text-xs">
                                                                    -
                                                                </span>
                                                            )}
                                                        </td>
                                                    );
                                                })}
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* ═══════════════════════════════════════════════════════════
                MODAL FITUR: "TERAPKAN IZIN / SAKIT RENTANG HARI"
                ═══════════════════════════════════════════════════════════ */}
            <Modal
                open={ruleModalOpen}
                title="⚡ Terapkan Izin / Sakit Rentang Hari"
                onClose={() => setRuleModalOpen(false)}
            >
                <form onSubmit={handleApplyRule} className="space-y-4">
                    <div className="bg-amber-50 border border-amber-200 rounded-md p-3 text-xs space-y-1 text-amber-900">
                        <p className="font-bold flex items-center gap-1.5">
                            <CalendarRange className="w-4 h-4 text-amber-700" />
                            Pencatatan Izin / Sakit Berhari-hari (Multi-Day Rule)
                        </p>
                        <p className="text-[11px] text-amber-800 leading-relaxed">
                            Mekanisme ini menerapkan status santri pada hari-hari yang Anda centang secara otomatis, baik seharian penuh (*Full Day*) maupun hanya jam tertentu saja (misal: Jam 1 & 2).
                        </p>
                    </div>

                    <div className="space-y-3 text-xs">
                        {/* Pilih Santri */}
                        <div>
                            <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                                Pilih Santri
                            </label>
                            <select
                                value={ruleStudentId}
                                onChange={(e) => setRuleStudentId(e.target.value)}
                                className="w-full px-3 py-1.5 border border-slate-300 rounded font-bold text-slate-900 bg-white"
                            >
                                {currentDayRows.map(s => (
                                    <option key={s.student_id} value={s.student_id}>
                                        {s.name} (NIS: {s.nis})
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* Status Kehadiran */}
                        <div>
                            <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                                Status Kehadiran
                            </label>
                            <div className="grid grid-cols-3 gap-2">
                                {[
                                    { value: 'izin', label: 'Izin', color: 'bg-blue-600 text-white' },
                                    { value: 'sakit', label: 'Sakit', color: 'bg-amber-500 text-white' },
                                    { value: 'alpa', label: 'Alpa', color: 'bg-rose-600 text-white' },
                                ].map(st => (
                                    <button
                                        key={st.value}
                                        type="button"
                                        onClick={() => setRuleStatus(st.value)}
                                        className={`py-1.5 text-xs font-bold rounded transition text-center border ${
                                            ruleStatus === st.value
                                                ? `${st.color} border-transparent shadow-xs`
                                                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                                        }`}
                                    >
                                        {st.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Pilih Hari yang Diterapkan */}
                        <div>
                            <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                                Terapkan Pada Hari (Rentang Terpilih)
                            </label>
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 p-2 bg-slate-50 border border-slate-200 rounded-md">
                                {daysList.map(d => {
                                    const isChecked = ruleSelectedDays.includes(d.date);
                                    return (
                                        <label key={d.date} className="flex items-center gap-1.5 text-xs text-slate-800 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={isChecked}
                                                onChange={() => {
                                                    if (isChecked) {
                                                        setRuleSelectedDays(prev => prev.filter(x => x !== d.date));
                                                    } else {
                                                        setRuleSelectedDays(prev => [...prev, d.date]);
                                                    }
                                                }}
                                                className="rounded border-slate-300 text-emerald-800 focus:ring-emerald-700"
                                            />
                                            <span className="font-medium">{d.day_name} ({d.date.substring(5)})</span>
                                        </label>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Lingkup Jam: Full Day vs Jam Tertentu */}
                        <div>
                            <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                                Lingkup Jam Pelajaran
                            </label>
                            <div className="flex items-center gap-4 mb-2">
                                <label className="flex items-center gap-1.5 cursor-pointer font-bold text-slate-800">
                                    <input
                                        type="radio"
                                        name="ruleScope"
                                        value="fullday"
                                        checked={ruleScope === 'fullday'}
                                        onChange={() => setRuleScope('fullday')}
                                        className="text-[#093c30]"
                                    />
                                    Full Day (Semua Jam Pelajaran)
                                </label>
                                <label className="flex items-center gap-1.5 cursor-pointer font-bold text-slate-800">
                                    <input
                                        type="radio"
                                        name="ruleScope"
                                        value="selected_hours"
                                        checked={ruleScope === 'selected_hours'}
                                        onChange={() => setRuleScope('selected_hours')}
                                        className="text-[#093c30]"
                                    />
                                    Jam Tertentu Saja
                                </label>
                            </div>

                            {/* Checklist Jam Tertentu */}
                            {ruleScope === 'selected_hours' && (
                                <div className="flex flex-wrap items-center gap-1.5 p-2 bg-slate-50 border border-slate-200 rounded-md">
                                    {availableRuleHours.map(({ order: hourNum, name: hourName }) => {
                                        const isChecked = ruleSelectedHours.includes(hourNum);
                                        return (
                                            <label key={hourNum} className="flex items-center gap-1 px-2 py-1 bg-white border border-slate-200 rounded text-[11px] font-bold cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={isChecked}
                                                    onChange={() => {
                                                        if (isChecked) {
                                                            setRuleSelectedHours(prev => prev.filter(x => x !== hourNum));
                                                        } else {
                                                            setRuleSelectedHours(prev => [...prev, hourNum]);
                                                        }
                                                    }}
                                                    className="rounded border-slate-300 text-emerald-800"
                                                />
                                                {hourName}
                                            </label>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* Catatan / Alasan */}
                        <div>
                            <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                                Catatan / Keterangan Alasan
                            </label>
                            <input
                                type="text"
                                placeholder="Misal: Izin sambangan keluarga / Istirahat di UKS"
                                value={ruleNotes}
                                onChange={(e) => setRuleNotes(e.target.value)}
                                className="w-full px-3 py-1.5 border border-slate-300 rounded text-xs bg-white text-slate-800"
                            />
                        </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-3 border-t">
                        <button
                            type="button"
                            onClick={() => setRuleModalOpen(false)}
                            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-md"
                        >
                            Batal
                        </button>
                        <button
                            type="submit"
                            className="px-5 py-2 bg-[#0b57d0] text-white text-xs font-bold rounded-md hover:bg-[#0842a0] shadow-xs flex items-center gap-1.5"
                        >
                            <Check className="w-4 h-4 text-blue-200" />
                            Terapkan ke Rentang Hari
                        </button>
                    </div>
                </form>
            </Modal>

            {/* ═══════════════════════════════════════════════════════════
                MODAL PRESENSI PERTEMUAN KE-N (PERSIS SCREENSHOT 2)
                ═══════════════════════════════════════════════════════════ */}
            <Modal
                open={!!singleMeetingModal}
                title={`Presensi Pertemuan ke-${singleMeetingModal?.meeting_number || '?'}`}
                onClose={() => setSingleMeetingModal(null)}
            >
                <form onSubmit={handleSaveSingleMeeting} className="space-y-4">
                    <div className="bg-slate-50 border border-slate-200 rounded-md p-3 text-xs space-y-1">
                        <p className="font-bold text-slate-800">
                            Isi kehadiran untuk mata pelajaran {sheet?.meta?.study || 'Kajian Kitab'} di kelas {sheet?.meta?.class_group}
                        </p>
                        <p className="text-slate-500 text-[11px]">
                            Status default telah diatur sebagai <b>Hadir</b>. Ubah status hanya jika santri sakit, izin, atau alpa.
                        </p>
                    </div>

                    <div className="max-h-[60vh] overflow-y-auto pr-1 border border-slate-200 rounded-md">
                        <table className="w-full text-xs">
                            <thead className="bg-slate-100 text-slate-700 sticky top-0 border-b border-slate-200 font-bold">
                                <tr>
                                    <th className="px-3 py-2 text-center w-12">No</th>
                                    <th className="px-3 py-2 text-left">Nama Siswa</th>
                                    <th className="px-3 py-2 text-left w-36">Status Kehadiran</th>
                                    <th className="px-3 py-2 text-left">Keterangan</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {sheet?.students?.map((st, idx) => (
                                    <tr key={st.student_id} className="hover:bg-slate-50">
                                        <td className="px-3 py-2 text-center text-slate-400 font-mono">
                                            {idx + 1}
                                        </td>
                                        <td className="px-3 py-2">
                                            <div className="font-bold text-slate-800 text-xs">{st.name}</div>
                                            <div className="text-[10px] text-slate-400 font-mono">NIS: {st.nis}</div>
                                        </td>
                                        <td className="px-3 py-2">
                                            <select
                                                value={singlePresencesMap[st.student_id]?.status || 'hadir'}
                                                onChange={(e) => setSinglePresencesMap(prev => ({
                                                    ...prev,
                                                    [st.student_id]: {
                                                        ...prev[st.student_id],
                                                        status: e.target.value
                                                    }
                                                }))}
                                                className={`w-full px-2 py-1.5 text-xs font-bold rounded border ${
                                                    singlePresencesMap[st.student_id]?.status === 'sakit' ? 'border-amber-300 bg-amber-50 text-amber-900' :
                                                    singlePresencesMap[st.student_id]?.status === 'izin' ? 'border-blue-300 bg-blue-50 text-blue-900' :
                                                    singlePresencesMap[st.student_id]?.status === 'alpa' ? 'border-rose-300 bg-rose-50 text-rose-900' :
                                                    'border-emerald-300 bg-emerald-50 text-emerald-900'
                                                }`}
                                            >
                                                <option value="hadir">Hadir</option>
                                                <option value="izin">Izin</option>
                                                <option value="sakit">Sakit</option>
                                                <option value="alpa">Alpa</option>
                                            </select>
                                        </td>
                                        <td className="px-3 py-2">
                                            <input
                                                type="text"
                                                placeholder="Keterangan (opsional)"
                                                value={singlePresencesMap[st.student_id]?.notes || ''}
                                                onChange={(e) => setSinglePresencesMap(prev => ({
                                                    ...prev,
                                                    [st.student_id]: {
                                                        ...prev[st.student_id],
                                                        notes: e.target.value
                                                    }
                                                }))}
                                                className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded bg-white text-slate-800"
                                            />
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    <div className="flex justify-end gap-2 pt-2 border-t">
                        <button
                            type="button"
                            onClick={() => setSingleMeetingModal(null)}
                            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-md"
                        >
                            Batal
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmittingSingle}
                            className="px-5 py-2 bg-[#0b57d0] text-white text-xs font-bold rounded-md hover:bg-[#0842a0] shadow-xs"
                        >
                            Simpan Presensi Pertemuan
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Modal Cetak Presensi (PDF) */}
            <PrintAttendanceModal
                open={printModalOpen}
                onClose={() => setPrintModalOpen(false)}
                currentGroup={currentGroup}
                currentDayObj={currentDayObj}
                studentRows={currentDayRows}
                notesMap={currentDayNotes}
                daysList={daysList}
                multiDayState={multiDayState}
                academicYear={currentGroup?.academic_year?.name || '1446/1447 H'}
                quarterName="Triwulan IV (Syawal - Dzulhijjah)"
                defaultMode={entryMode === 'weekly' ? 'weekly' : 'daily'}
            />
        </div>
    );
}
