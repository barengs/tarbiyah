import React from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../atoms/Card';
import {
    ResponsiveContainer,
    LineChart,
    Line,
    XAxis,
    YAxis,
    Tooltip,
    CartesianGrid,
} from 'recharts';

/**
 * Organism Grafik Presensi KBM 7 Hari Terakhir
 * Data trend diterima dari database (student_presences + teaching_journals) via DashboardController.
 */
export default function PresenceChartCard({ data = [], className = '' }) {
    const activeDays = data.filter((d) => (d.total || 0) > 0);
    const totalRecords = activeDays.reduce((sum, d) => sum + (d.total || 0), 0);
    const totalHadir = activeDays.reduce((sum, d) => sum + (d.hadir || 0), 0);
    const totalIzinSakit = activeDays.reduce((sum, d) => sum + (d.izin || 0) + (d.sakit || 0), 0);
    const totalAlpa = activeDays.reduce((sum, d) => sum + (d.alpa || 0), 0);

    const avgHadir = totalRecords > 0 ? ((totalHadir / totalRecords) * 100).toFixed(1) : '0.0';
    const avgIzinSakit = totalRecords > 0 ? ((totalIzinSakit / totalRecords) * 100).toFixed(1) : '0.0';
    const avgAlpa = totalRecords > 0 ? ((totalAlpa / totalRecords) * 100).toFixed(1) : '0.0';

    return (
        <Card className={`h-full flex flex-col ${className}`}>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <CardTitle>Statistik Presensi KBM 7 Hari Terakhir</CardTitle>
                    <CardDescription>
                        Persentase kehadiran santri (Hadir, Izin/Sakit, dan Alpa) berdasarkan jurnal presensi harian
                    </CardDescription>
                </div>
                {/* Legenda Indikator */}
                <div className="flex items-center gap-4 text-xs font-semibold text-slate-600 shrink-0">
                    <span className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" />
                        Hadir
                    </span>
                    <span className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-sky-600" />
                        Izin / Sakit
                    </span>
                    <span className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
                        Alpa
                    </span>
                </div>
            </CardHeader>

            <CardContent className="flex-1 flex flex-col justify-between pt-4 pb-0">
                {/* Grafik Area */}
                <div className="w-full h-56">
                    <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                            <XAxis
                                dataKey="day"
                                stroke="#94a3b8"
                                fontSize={11}
                                tickLine={false}
                                axisLine={{ stroke: '#e2e8f0' }}
                            />
                            <YAxis
                                domain={[0, 100]}
                                ticks={[0, 25, 50, 75, 100]}
                                unit="%"
                                stroke="#94a3b8"
                                fontSize={11}
                                tickLine={false}
                                axisLine={false}
                            />
                            <Tooltip
                                formatter={(value, name) => [`${value}%`, name]}
                                contentStyle={{
                                    backgroundColor: '#ffffff',
                                    borderRadius: '12px',
                                    border: '1px solid #e2e8f0',
                                    boxShadow: '0 4px 12px rgba(0,0,0,0.06)',
                                    fontSize: '12px',
                                }}
                            />
                            <Line
                                type="monotone"
                                dataKey="hadir_rate"
                                name="Hadir"
                                stroke="#059669"
                                strokeWidth={2.5}
                                dot={{ fill: '#059669', r: 3.5 }}
                                activeDot={{ r: 5 }}
                            />
                            <Line
                                type="monotone"
                                dataKey="izin_sakit_rate"
                                name="Izin / Sakit"
                                stroke="#0284c7"
                                strokeWidth={2}
                                strokeDasharray="4 4"
                                dot={{ fill: '#0284c7', r: 3 }}
                            />
                            <Line
                                type="monotone"
                                dataKey="alpa_rate"
                                name="Alpa"
                                stroke="#ef4444"
                                strokeWidth={2}
                                dot={{ fill: '#ef4444', r: 3 }}
                            />
                        </LineChart>
                    </ResponsiveContainer>
                </div>

                {/* 3 Rerata Bar Bawah */}
                <div className="grid grid-cols-3 divide-x divide-slate-100 border-t border-slate-100 bg-slate-50/60 -mx-6 mt-4 p-4 text-center">
                    <div>
                        <p className="text-[11px] text-slate-500 font-medium">Rerata Hadir (7 Hari)</p>
                        <p className="text-lg font-extrabold text-emerald-700 mt-0.5">{avgHadir}%</p>
                    </div>
                    <div>
                        <p className="text-[11px] text-slate-500 font-medium">Izin / Sakit</p>
                        <p className="text-lg font-extrabold text-sky-700 mt-0.5">{avgIzinSakit}%</p>
                    </div>
                    <div>
                        <p className="text-[11px] text-slate-500 font-medium">Alpa</p>
                        <p className="text-lg font-extrabold text-red-600 mt-0.5">{avgAlpa}%</p>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}
