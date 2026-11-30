import React, { useMemo, useState } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router, useForm } from '@inertiajs/react';

const WEEKDAYS_JP = ['日', '月', '火', '水', '木', '金', '土'];

function formatDateKey(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function formatShortMonthDayWithWeek(dateObj) {
    const m = dateObj.getMonth() + 1;
    const d = dateObj.getDate();
    const w = WEEKDAYS_JP[dateObj.getDay()];
    return `${m}/${d}(${w})`;
}

// 基準日の週の月曜日〜土曜日を第1週として5週間分（30日）を生成
function buildFiveWeeksMonToSat(baseDate = new Date()) {
    const current = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
    const dayOfWeek = current.getDay(); // 0=日, 1=月, ..., 6=土
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const week1Monday = new Date(current);
    week1Monday.setDate(current.getDate() + diffToMonday);

    const weeks = [];
    for (let w = 0; w < 5; w++) {
        const days = [];
        for (let d = 0; d < 6; d++) { // 月〜土
            const cellDate = new Date(week1Monday);
            cellDate.setDate(week1Monday.getDate() + w * 7 + d);
            days.push({
                dateKey: formatDateKey(cellDate),
                label: formatShortMonthDayWithWeek(cellDate),
                isSaturday: d === 5,
            });
        }
        weeks.push({
            weekNumber: w + 1,
            days,
        });
    }
    return weeks;
}

export default function Index({
    auth,
    applications = [],
    users = [],
    currentUserDepartment = null,
    areaMatrixRows = [],
    conferenceRoomReservations = [],
}) {
    const [editingApp, setEditingApp] = useState(null);
    const [selectedReservationModal, setSelectedReservationModal] = useState(null); // { row, dateInfo, entries }

    // 表内ヘッダーのプルダウン絞り込み状態
    const [filterSecurityLevel, setFilterSecurityLevel] = useState('');
    const [filterDepartment, setFilterDepartment] = useState('');
    const [filterArea, setFilterArea] = useState('');

    const { data, setData, put, processing, reset, errors } = useForm({
        host_id: '',
        actual_start_at: '',
        actual_end_at: '',
    });

    const isAdmin = Number(auth?.user?.is_admin) === 1;
    const userRole = String(auth?.user?.role || '').toLowerCase();
    const canViewApprovals =
        isAdmin || ['class_b', 'class_k'].includes(userRole);

    const resolvedUserDept = useMemo(() => {
        if (currentUserDepartment) return String(currentUserDepartment).trim();
        if (typeof auth?.user?.department_name === 'string') return auth.user.department_name.trim();
        if (typeof auth?.user?.department === 'string') return auth.user.department.trim();
        return String(auth?.user?.department?.name || '').trim();
    }, [currentUserDepartment, auth?.user]);

    const weeks = useMemo(() => buildFiveWeeksMonToSat(new Date()), []);
    const allMatrixDays = useMemo(() => weeks.flatMap((w) => w.days), [weeks]);

    const getDepartmentLabel = (department, fallback = '未設定') => {
        if (!department) {
            return fallback;
        }
        if (typeof department === 'string') {
            return department.trim() || fallback;
        }
        return (department.name || '').trim() || fallback;
    };

    const getUserDepartmentLabel = (targetUser, fallback = '未設定') => {
        if (!targetUser) {
            return fallback;
        }
        if (typeof targetUser.department_name === 'string' && targetUser.department_name.trim() !== '') {
            return targetUser.department_name.trim();
        }
        return getDepartmentLabel(targetUser.department, fallback);
    };

    const canEditOrDelete = (app) => {
        if (typeof app?.can_edit_delete === 'boolean') {
            return app.can_edit_delete;
        }
        if (isAdmin) return true;

        const appDept = getUserDepartmentLabel(app?.applicant, '') || getUserDepartmentLabel(app?.host, '');
        if (['class_b', 'class_k'].includes(userRole)) {
            if (resolvedUserDept && appDept && resolvedUserDept === appDept) {
                return true;
            }
            if (auth?.user?.department_id != null && (
                Number(app?.applicant?.department_id) === Number(auth.user.department_id) ||
                Number(app?.host?.department_id) === Number(auth.user.department_id)
            )) {
                return true;
            }
            return false;
        }

        if (userRole === 'class_na') {
            return Number(app?.applicant_id) === Number(auth?.user?.id) ||
                Number(app?.host_id) === Number(auth?.user?.id);
        }

        return Number(app?.applicant_id) === Number(auth?.user?.id) ||
            Number(app?.host_id) === Number(auth?.user?.id);
    };

    const displayRows = useMemo(() => {
        if (Array.isArray(areaMatrixRows) && areaMatrixRows.length > 0) {
            return areaMatrixRows;
        }

        const map = new Map();
        (applications || []).forEach((app) => {
            const level = app.security_area || 'A';
            const dept = getUserDepartmentLabel(app.host, '—');
            const roomName = app.room_name || '—';
            const key = `${level}__${dept}__${roomName}`;

            const allowed = isAdmin
                || level === 'A'
                || (resolvedUserDept && dept === resolvedUserDept);

            if (!allowed) return;

            if (!map.has(key)) {
                map.set(key, {
                    key,
                    security_level: level,
                    department: dept,
                    area: '—',
                    name: roomName,
                });
            }
        });

        return Array.from(map.values());
    }, [areaMatrixRows, applications, isAdmin, resolvedUserDept]);

    // プルダウン選択肢を他の選択条件と連動させて算出
    const securityLevelOptions = useMemo(() => {
        const set = new Set();
        displayRows.forEach((r) => {
            const dept = r.department || '—';
            const area = r.area || '—';
            if (filterDepartment && dept !== filterDepartment) return;
            if (filterArea && area !== filterArea) return;
            set.add(r.security_level || '—');
        });
        return Array.from(set).sort();
    }, [displayRows, filterDepartment, filterArea]);

    const departmentOptions = useMemo(() => {
        const set = new Set();
        displayRows.forEach((r) => {
            const level = r.security_level || '—';
            const area = r.area || '—';
            if (filterSecurityLevel && level !== filterSecurityLevel) return;
            if (filterArea && area !== filterArea) return;
            set.add(r.department || '—');
        });
        return Array.from(set).sort();
    }, [displayRows, filterSecurityLevel, filterArea]);

    const areaOptions = useMemo(() => {
        const set = new Set();
        displayRows.forEach((r) => {
            const level = r.security_level || '—';
            const dept = r.department || '—';
            if (filterSecurityLevel && level !== filterSecurityLevel) return;
            if (filterDepartment && dept !== filterDepartment) return;
            set.add(r.area || '—');
        });
        return Array.from(set).sort();
    }, [displayRows, filterSecurityLevel, filterDepartment]);

    // プルダウン選択値で絞り込んだ行一覧
    const filteredMatrixRows = useMemo(() => {
        return displayRows.filter((r) => {
            const level = r.security_level || '—';
            const dept = r.department || '—';
            const area = r.area || '—';

            if (filterSecurityLevel && level !== filterSecurityLevel) return false;
            if (filterDepartment && dept !== filterDepartment) return false;
            if (filterArea && area !== filterArea) return false;
            return true;
        });
    }, [displayRows, filterSecurityLevel, filterDepartment, filterArea]);

    const handleResetFilters = () => {
        setFilterSecurityLevel('');
        setFilterDepartment('');
        setFilterArea('');
    };

    // 部屋名 × 日付(YYYY-MM-DD) で「入館申請」と「会議室予約管理の予約」の両方をまとめるマップを構築
    const bookingsByRoomAndDate = useMemo(() => {
        const map = new Map();

        const normalizeRoomKey = (name) => String(name || '').trim();

        const appendEntry = (roomName, dateKey, entry) => {
            const cleanRoom = normalizeRoomKey(roomName);
            if (!cleanRoom || !dateKey) return;
            const mapKey = `${cleanRoom}__${dateKey}`;
            const list = map.get(mapKey) || [];
            list.push(entry);
            map.set(mapKey, list);
        };

        // 1. 入館申請（VisitorApplication）
        (applications || []).forEach((app) => {
            if (!app.room_name || !app.start_at) return;

            const startDate = new Date(app.start_at);
            const endDate = app.end_at ? new Date(app.end_at) : new Date(app.start_at);
            if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) return;

            const cursor = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
            const last = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());

            while (cursor <= last) {
                appendEntry(app.room_name, formatDateKey(cursor), {
                    kind: 'visitor_application',
                    id: app.id,
                    app,
                });
                cursor.setDate(cursor.getDate() + 1);
            }
        });

        // 2. 会議室予約管理（Conference_room.reservations）
        (conferenceRoomReservations || []).forEach((res) => {
            if (!res.room_name) return;

            let dateKey = '';
            if (res.date) {
                dateKey = String(res.date).trim().slice(0, 10);
            } else if (res.start_at) {
                const rawStart = String(res.start_at).trim();
                if (/^\d{4}-\d{2}-\d{2}/.test(rawStart)) {
                    dateKey = rawStart.slice(0, 10);
                } else {
                    const d = new Date(rawStart);
                    if (!Number.isNaN(d.getTime())) {
                        dateKey = formatDateKey(d);
                    }
                }
            }
            if (!dateKey) return;

            const startTimeLabel = res.start_time
                ? String(res.start_time).slice(0, 5)
                : (res.start_at ? String(res.start_at).replace('T', ' ').slice(11, 16) : '');
            const endTimeLabel = res.end_time
                ? String(res.end_time).slice(0, 5)
                : (res.end_at ? String(res.end_at).replace('T', ' ').slice(11, 16) : '');

            appendEntry(res.room_name, dateKey, {
                kind: 'conference_reservation',
                id: `conf_${res.id}`,
                reservation: {
                    ...res,
                    dateKey,
                    startTimeLabel,
                    endTimeLabel,
                },
            });
        });

        return map;
    }, [applications, conferenceRoomReservations]);

    const handleRowClick = (app) => {
        if (!app.can_modify || app.status !== 'approved') return;

        setEditingApp(app);
        setData({
            host_id: app.host_id || '',
            actual_start_at: app.actual_start_at ? app.actual_start_at.replace(' ', 'T').slice(0, 16) : '',
            actual_end_at: app.actual_end_at ? app.actual_end_at.replace(' ', 'T').slice(0, 16) : '',
        });
    };

    const handleCloseModal = () => {
        setEditingApp(null);
        reset();
    };

    const handleDraftSubmit = (e) => {
        e.preventDefault();
        if (!editingApp) return;

        put(route('visitor-applications.update-progress', editingApp.id), {
            data: {
                ...data,
                actual_end_at: '',
            },
            onSuccess: () => {
                handleCloseModal();
            },
        });
    };

    const handleCompleteSubmit = (e) => {
        e.preventDefault();
        if (!editingApp) return;

        if (!data.actual_end_at) {
            alert('本登録を行うには「実際の終了日時」の入力が必要です。');
            return;
        }

        put(route('visitor-applications.update-progress', editingApp.id), {
            onSuccess: () => {
                handleCloseModal();
            },
        });
    };

    const handleDeleteReservation = (app) => {
        if (!confirm(`「${app.company_name}（${app.room_name}）」の予約を削除しますか？`)) {
            return;
        }

        router.delete(route('visitor-applications.destroy', app.id), {
            preserveScroll: true,
            onSuccess: () => {
                setSelectedReservationModal((prev) => {
                    if (!prev) return null;
                    const remaining = prev.entries.filter(
                        (entry) => !(entry.kind === 'visitor_application' && entry.app.id === app.id)
                    );
                    return remaining.length > 0 ? { ...prev, entries: remaining } : null;
                });
            },
        });
    };

    const formatDateTime = (dtStr) => {
        if (!dtStr) return '';
        const cleaned = dtStr.replace('T', ' ');
        return cleaned.length >= 16 ? cleaned.slice(0, 16) : cleaned;
    };

    const translateStatus = (status) => {
        switch (status) {
            case 'approved': return '承認済';
            case 'pending': return '承認待ち';
            case 'rejected': return '却下';
            default: return status;
        }
    };

    const getAreaName = (area) => {
        switch (area) {
            case 'A': return 'エリアA (応接室・集会所・食堂)';
            case 'B': return 'エリアB (各部署 会議室)';
            case 'C': return 'エリアC (システム部執務室)';
            case 'D': return 'エリアD (サーバー室・NWコントロール室)';
            default: return area;
        }
    };

    const translateTransportation = (transport) => {
        switch (transport) {
            case 'train': return '電車';
            case 'bus': return 'バス';
            case 'taxi': return 'タクシー';
            case 'car': return '車';
            case 'walk': return '徒歩';
            default: return transport;
        }
    };

    const hasActiveFilter = Boolean(filterSecurityLevel || filterDepartment || filterArea);

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 w-full">
                    <h2 className="font-semibold text-xl text-gray-800 leading-tight">訪問者(入館)申請管理</h2>
                    <div className="flex flex-wrap gap-2">
                        <a
                            href="http://18.182.179.224/dashboard"
                            className="bg-gray-500 text-white px-4 py-2 rounded-md text-sm font-semibold hover:bg-gray-600 transition"
                        >
                            ポータルに戻る
                        </a>
                        {isAdmin && (
                            <Link
                                href={route('admin.index')}
                                className="bg-purple-600 text-white px-4 py-2 rounded-md text-sm font-semibold hover:bg-purple-700 transition"
                            >
                                管理者画面
                            </Link>
                        )}
                        <Link
                            href={route('visitor-applications.create')}
                            className="bg-blue-600 text-white px-4 py-2 rounded-md text-sm font-semibold hover:bg-blue-700 transition"
                        >
                            新規入館申請
                        </Link>
                        {canViewApprovals && (
                            <Link
                                href={route('visitor-applications.approvals')}
                                className="bg-gray-600 text-white px-4 py-2 rounded-md text-sm font-semibold hover:bg-gray-700 transition"
                            >
                                承認タスク確認
                            </Link>
                        )}
                        <Link
                            href={route('visitor-applications.history')}
                            className="bg-indigo-600 text-white px-4 py-2 rounded-md text-sm font-semibold hover:bg-indigo-700 transition"
                        >
                            対応履歴確認
                        </Link>
                        <a
                            href="/visitor-management/files/visitor_guide.html"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="bg-teal-600 text-white px-4 py-2 rounded-md text-sm font-semibold hover:bg-teal-700 transition"
                        >
                            利用ガイド
                        </a>
                    </div>
                </div>
            }
        >
            <Head title="入館申請一覧" />

            <div className="py-12 w-full max-w-full mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
                {/* 「申請一覧」の上に5週間分の予約マトリクスを表示 */}
                <div className="bg-white overflow-hidden shadow-sm sm:rounded-lg p-6 w-full">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
                        <div className="flex items-center gap-3">
                            <h3 className="text-lg font-bold text-gray-700">エリア・場所別 予約状況（5週間分）</h3>
                            {hasActiveFilter && (
                                <button
                                    type="button"
                                    onClick={handleResetFilters}
                                    className="text-xs bg-gray-200 hover:bg-gray-300 text-gray-700 px-2.5 py-1 rounded font-semibold transition"
                                >
                                    絞り込み解除
                                </button>
                            )}
                        </div>
                        <span className="text-xs text-gray-500">
                            ※入館申請および会議室予約管理の予約状況を反映しています。「予約あり」をクリックすると詳細確認・編集・削除ができます。
                        </span>
                    </div>

                    {displayRows.length === 0 ? (
                        <p className="text-gray-500 text-center py-4">表示対象のエリア・場所はありません。</p>
                    ) : (
                        <div className="overflow-x-auto w-full border border-gray-200 rounded">
                            <table className="min-w-full divide-y divide-gray-200 text-xs">
                                <thead>
                                    <tr className="bg-gray-100">
                                        <th rowSpan={2} className="px-2 py-2 text-left font-bold text-gray-700 border-r whitespace-nowrap sticky left-0 bg-gray-100 z-10 align-top">
                                            <div className="mb-1">セキュリティレベル</div>
                                            <select
                                                aria-label="セキュリティレベル絞り込み"
                                                value={filterSecurityLevel}
                                                onChange={(e) => setFilterSecurityLevel(e.target.value)}
                                                onClick={(e) => e.stopPropagation()}
                                                className="w-full text-xs font-normal border-gray-300 rounded py-1 px-1.5 bg-white text-gray-800 focus:border-indigo-500 focus:ring-indigo-500"
                                            >
                                                <option value="">すべて</option>
                                                {securityLevelOptions.map((opt) => (
                                                    <option key={opt} value={opt}>{opt}</option>
                                                ))}
                                            </select>
                                        </th>
                                        <th rowSpan={2} className="px-2 py-2 text-left font-bold text-gray-700 border-r whitespace-nowrap align-top">
                                            <div className="mb-1">部署</div>
                                            <select
                                                aria-label="部署絞り込み"
                                                value={filterDepartment}
                                                onChange={(e) => setFilterDepartment(e.target.value)}
                                                onClick={(e) => e.stopPropagation()}
                                                className="w-full text-xs font-normal border-gray-300 rounded py-1 px-1.5 bg-white text-gray-800 focus:border-indigo-500 focus:ring-indigo-500"
                                            >
                                                <option value="">すべて</option>
                                                {departmentOptions.map((opt) => (
                                                    <option key={opt} value={opt}>{opt}</option>
                                                ))}
                                            </select>
                                        </th>
                                        <th rowSpan={2} className="px-2 py-2 text-left font-bold text-gray-700 border-r whitespace-nowrap align-top">
                                            <div className="mb-1">エリア</div>
                                            <select
                                                aria-label="エリア絞り込み"
                                                value={filterArea}
                                                onChange={(e) => setFilterArea(e.target.value)}
                                                onClick={(e) => e.stopPropagation()}
                                                className="w-full text-xs font-normal border-gray-300 rounded py-1 px-1.5 bg-white text-gray-800 focus:border-indigo-500 focus:ring-indigo-500"
                                            >
                                                <option value="">すべて</option>
                                                {areaOptions.map((opt) => (
                                                    <option key={opt} value={opt}>{opt}</option>
                                                ))}
                                            </select>
                                        </th>
                                        <th rowSpan={2} className="px-3 py-2 text-left font-bold text-gray-700 border-r whitespace-nowrap align-middle">
                                            名称
                                        </th>
                                        {weeks.map((week) => (
                                            <th
                                                key={week.weekNumber}
                                                colSpan={week.days.length}
                                                className="px-2 py-1.5 text-center font-bold text-gray-700 border-r last:border-r-0 bg-indigo-50/70"
                                            >
                                                第{week.weekNumber}週（{week.days[0].label} 〜 {week.days[week.days.length - 1].label}）
                                            </th>
                                        ))}
                                    </tr>
                                    <tr className="bg-gray-50">
                                        {allMatrixDays.map((day) => (
                                            <th
                                                key={day.dateKey}
                                                className={`px-2 py-1.5 text-center font-semibold border-r last:border-r-0 whitespace-nowrap ${
                                                    day.isSaturday ? 'text-blue-700 bg-blue-50/40' : 'text-gray-600'
                                                }`}
                                            >
                                                {day.label}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-gray-200">
                                    {filteredMatrixRows.length === 0 ? (
                                        <tr>
                                            <td colSpan={4 + allMatrixDays.length} className="px-4 py-6 text-center text-gray-500">
                                                選択した絞り込み条件に一致する行はありません。
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredMatrixRows.map((row) => {
                                            const cleanRowName = String(row.name || '').trim();
                                            return (
                                                <tr key={row.key} className="hover:bg-gray-50/60">
                                                    <td className="px-3 py-2 font-bold text-gray-800 border-r whitespace-nowrap sticky left-0 bg-white z-10">
                                                        {row.security_level || '—'}
                                                    </td>
                                                    <td className="px-3 py-2 text-gray-700 border-r whitespace-nowrap">
                                                        {row.department || '—'}
                                                    </td>
                                                    <td className="px-3 py-2 text-gray-700 border-r whitespace-nowrap">
                                                        {row.area || '—'}
                                                    </td>
                                                    <td className="px-3 py-2 font-medium text-gray-900 border-r whitespace-nowrap">
                                                        {row.name}
                                                    </td>
                                                    {allMatrixDays.map((day) => {
                                                        const dayEntries = bookingsByRoomAndDate.get(`${cleanRowName}__${day.dateKey}`) || [];
                                                        const hasBooking = dayEntries.length > 0;

                                                        return (
                                                            <td
                                                                key={day.dateKey}
                                                                className={`px-1.5 py-2 text-center border-r last:border-r-0 whitespace-nowrap ${
                                                                    day.isSaturday ? 'bg-blue-50/20' : ''
                                                                }`}
                                                            >
                                                                {hasBooking ? (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() =>
                                                                            setSelectedReservationModal({
                                                                                row,
                                                                                dateInfo: day,
                                                                                entries: dayEntries,
                                                                            })
                                                                        }
                                                                        className="inline-flex items-center px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-bold hover:bg-indigo-200 transition cursor-pointer"
                                                                    >
                                                                        予約あり{dayEntries.length > 1 ? `(${dayEntries.length})` : ''}
                                                                    </button>
                                                                ) : (
                                                                    <span className="text-gray-300">—</span>
                                                                )}
                                                            </td>
                                                        );
                                                    })}
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                {/* 既存の「申請一覧」 */}
                <div className="bg-white overflow-hidden shadow-sm sm:rounded-lg p-6 w-full">
                    <h3 className="text-lg font-bold text-gray-700 mb-2">申請一覧</h3>
                    <p className="text-xs text-gray-500 mb-4">※一覧の行をクリックすると、実際の対応実績の登録や「仮登録」を行えます。（※ステータスが承認済みのものに限ります）</p>

                    {applications.length === 0 ? (
                        <p className="text-gray-500 text-center py-6">該当する進行中の入館申請はありません。</p>
                    ) : (
                        <div className="overflow-x-auto w-full">
                            <table className="min-w-full divide-y divide-gray-200">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">来訪日時（予定 / 実績）</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">セキュリティエリア</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">入室先 部署名</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">来訪者所属会社</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">来訪者</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">連絡先</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">ステータス</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">操作</th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-gray-200">
                                    {applications.map((app) => {
                                        const isDraft = app.actual_start_at && !app.actual_end_at;
                                        const isNotRegistered = !app.actual_start_at;
                                        const isApproved = app.status === 'approved';

                                        return (
                                            <tr
                                                key={app.id}
                                                onClick={() => handleRowClick(app)}
                                                className={`transition ${
                                                    isApproved ? 'cursor-pointer' : 'cursor-default'
                                                } ${
                                                    isDraft ? 'bg-amber-50/60 hover:bg-amber-100/60' :
                                                    isNotRegistered ? 'hover:bg-gray-50' : 'bg-indigo-50/40 hover:bg-indigo-100/50'
                                                }`}
                                            >
                                                <td className="px-4 py-4 text-sm text-gray-900 whitespace-nowrap">
                                                    <div className="text-xs text-gray-600 font-medium space-y-0.5">
                                                        <div>開始予定: {formatDateTime(app.start_at)}</div>
                                                        <div>終了予定: {formatDateTime(app.end_at)}</div>
                                                    </div>
                                                    {app.actual_start_at ? (
                                                        <div className={`text-xs font-semibold mt-1.5 space-y-0.5 border-t pt-1 ${
                                                            isDraft ? 'text-amber-700 border-amber-200' : 'text-indigo-700 border-indigo-200'
                                                        }`}>
                                                            <div>開始実績: {formatDateTime(app.actual_start_at)}</div>
                                                            <div>
                                                                終了実績: {app.actual_end_at ? formatDateTime(app.actual_end_at) : (
                                                                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 ml-1">
                                                                        仮登録中（対応中）
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <div className="mt-1.5">
                                                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-orange-100 text-orange-800">
                                                                実績未登録
                                                            </span>
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="px-4 py-4 text-sm text-gray-500 whitespace-nowrap">
                                                    {getAreaName(app.security_area)}
                                                    <div className="text-xs text-gray-400">{app.room_name}</div>
                                                </td>
                                                <td className="px-4 py-4 text-sm text-gray-900 whitespace-nowrap">
                                                    {getUserDepartmentLabel(app.host, '未設定')}
                                                    <div className="text-xs text-gray-500">対応者: {app.host?.name}</div>
                                                </td>
                                                <td className="px-4 py-4 text-sm text-gray-900 whitespace-nowrap">
                                                    {app.company_name}
                                                </td>
                                                <td className="px-4 py-4 text-sm text-gray-900 whitespace-nowrap">
                                                    {app.visitors && app.visitors.length > 0 ? (
                                                        <div className="space-y-1">
                                                            {app.visitors.map((v, idx) => (
                                                                <div key={idx} className="text-xs text-gray-800 whitespace-nowrap">
                                                                    <span className="font-medium">{v.name}</span>
                                                                    <span className="text-gray-500 ml-1">({translateTransportation(v.transportation)})</span>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <span className="text-xs text-gray-400">来訪者情報なし</span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-4 text-sm text-gray-500 whitespace-nowrap">
                                                    {app.visitors && app.visitors.length > 0 ? (
                                                        <div className="space-y-1">
                                                            {app.visitors.map((v, idx) => (
                                                                <div key={idx} className="text-xs whitespace-nowrap">
                                                                    {v.phone}
                                                                </div>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <span className="text-xs text-gray-400">-</span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-4 text-sm whitespace-nowrap">
                                                    <div className="flex flex-col gap-1 items-start">
                                                        <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                                                            app.status === 'approved' ? 'bg-green-100 text-green-800' :
                                                            app.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                                                            'bg-red-100 text-red-800'
                                                        }`}>
                                                            {translateStatus(app.status)}
                                                        </span>
                                                        {isDraft && (
                                                            <span className="px-2 inline-flex text-[10px] leading-4 font-bold rounded-full bg-amber-200 text-amber-900">
                                                                進行中 (仮登録)
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-4 text-sm font-medium whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                                    {app.can_modify && (
                                                        <div className="flex space-x-3">
                                                            <Link
                                                                href={route('visitor-applications.edit', app.id)}
                                                                className="text-indigo-600 hover:text-indigo-900"
                                                            >
                                                                詳細
                                                            </Link>
                                                            <Link
                                                                href={route('visitor-applications.destroy', app.id)}
                                                                method="delete"
                                                                as="button"
                                                                className="text-red-600 hover:text-red-900"
                                                                onClick={(e) => {
                                                                    if (!confirm('本当にこの申請を削除しますか？')) {
                                                                        e.preventDefault();
                                                                    }
                                                                }}
                                                            >
                                                                削除
                                                            </Link>
                                                        </div>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>

            {/* 「予約あり」クリック時の予約詳細・編集・削除モーダル */}
            {selectedReservationModal && (
                <div className="fixed inset-0 bg-gray-600 bg-opacity-75 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-lg p-6 max-w-2xl w-full shadow-xl max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between border-b pb-3 mb-4">
                            <div>
                                <h3 className="text-lg font-bold text-gray-900">
                                    予約詳細（{selectedReservationModal.row.name} / {selectedReservationModal.dateInfo.label}）
                                </h3>
                                <p className="text-xs text-gray-500 mt-0.5">
                                    セキュリティレベル: {selectedReservationModal.row.security_level} ／ 部署: {selectedReservationModal.row.department} ／ エリア: {selectedReservationModal.row.area}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedReservationModal(null)}
                                className="text-gray-400 hover:text-gray-600 text-xl font-bold px-2"
                            >
                                ×
                            </button>
                        </div>

                        <div className="space-y-4">
                            {selectedReservationModal.entries.map((entry) => {
                                if (entry.kind === 'conference_reservation') {
                                    const res = entry.reservation;
                                    return (
                                        <div key={entry.id} className="border border-blue-200 rounded-lg p-4 bg-blue-50/50 space-y-2 text-sm">
                                            <div className="flex items-center justify-between">
                                                <span className="font-bold text-gray-900">{res.title || '会議室予約'}</span>
                                                <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-blue-100 text-blue-800">
                                                    会議室予約管理
                                                </span>
                                            </div>
                                            <div className="text-xs text-gray-700 space-y-1">
                                                <div><strong>日付:</strong> {res.dateKey}</div>
                                                <div>
                                                    <strong>予約時間:</strong> {res.startTimeLabel || '—'} 〜 {res.endTimeLabel || '—'}
                                                </div>
                                                <div><strong>会議室:</strong> {res.room_name}</div>
                                            </div>
                                            <div className="pt-2 border-t border-blue-200 text-xs text-gray-500">
                                                ※会議室予約管理側の予約は全予約状況一覧（/conference-room/admin/reservations）から管理してください。
                                            </div>
                                        </div>
                                    );
                                }

                                const app = entry.app;
                                const permitted = canEditOrDelete(app);
                                return (
                                    <div key={entry.id} className="border rounded-lg p-4 bg-gray-50 space-y-2 text-sm">
                                        <div className="flex items-center justify-between">
                                            <span className="font-bold text-gray-900">{app.company_name}</span>
                                            <div className="flex items-center gap-2">
                                                <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-indigo-100 text-indigo-800">
                                                    入館申請
                                                </span>
                                                <span className={`px-2 py-0.5 text-xs font-semibold rounded-full ${
                                                    app.status === 'approved' ? 'bg-green-100 text-green-800' :
                                                    app.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                                                    'bg-red-100 text-red-800'
                                                }`}>
                                                    {translateStatus(app.status)}
                                                </span>
                                            </div>
                                        </div>
                                        <div className="text-xs text-gray-700 space-y-1">
                                            <div><strong>来訪予定日時:</strong> {formatDateTime(app.start_at)} 〜 {formatDateTime(app.end_at)}</div>
                                            <div><strong>入室先:</strong> {app.room_name}（エリア {app.security_area}）</div>
                                            <div><strong>対応予定者:</strong> {getUserDepartmentLabel(app.host, '未設定')} - {app.host?.name || '—'}</div>
                                            <div><strong>申請者:</strong> {getUserDepartmentLabel(app.applicant, '未設定')} - {app.applicant?.name || '—'}</div>
                                            {app.visitors && app.visitors.length > 0 && (
                                                <div>
                                                    <strong>来訪者:</strong>{' '}
                                                    {app.visitors.map((v) => `${v.name}（${v.phone} / ${translateTransportation(v.transportation)}）`).join('、')}
                                                </div>
                                            )}
                                        </div>

                                        <div className="flex justify-end gap-2 pt-3 border-t border-gray-200">
                                            {permitted ? (
                                                <>
                                                    <Link
                                                        href={route('visitor-applications.edit', app.id)}
                                                        className="bg-indigo-600 text-white px-3.5 py-1.5 rounded-md text-xs font-semibold hover:bg-indigo-700 transition"
                                                    >
                                                        編集
                                                    </Link>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDeleteReservation(app)}
                                                        className="bg-red-600 text-white px-3.5 py-1.5 rounded-md text-xs font-semibold hover:bg-red-700 transition"
                                                    >
                                                        削除
                                                    </button>
                                                </>
                                            ) : (
                                                <span className="text-xs text-gray-400">
                                                    ※この予約の編集・削除権限がありません
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        <div className="flex justify-end mt-5 pt-3 border-t">
                            <button
                                type="button"
                                onClick={() => setSelectedReservationModal(null)}
                                className="bg-gray-300 text-gray-700 px-4 py-2 rounded-md text-xs font-semibold hover:bg-gray-400 transition"
                            >
                                閉じる
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* 実際の対応実績登録モーダル */}
            {editingApp && (
                <div className="fixed inset-0 bg-gray-500 bg-opacity-75 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg p-6 max-w-lg w-full shadow-xl">
                        <h3 className="text-lg font-bold text-gray-900 mb-1">
                            実際の対応実績の登録 ({editingApp.company_name})
                        </h3>
                        <div className="bg-gray-50 p-2.5 rounded mb-3 text-xs text-gray-600 border">
                            <div><strong>開始予定:</strong> {formatDateTime(editingApp.start_at)}</div>
                            <div><strong>終了予定:</strong> {formatDateTime(editingApp.end_at)}</div>
                        </div>
                        <p className="text-xs text-indigo-600 mb-4 font-medium">
                            ※「仮登録する」で進行中に留めるか、「本登録（完了）する」を入力して履歴ページへ移動します。
                        </p>

                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700">実際の開始日時</label>
                                <input
                                    type="datetime-local"
                                    value={data.actual_start_at}
                                    onChange={(e) => setData('actual_start_at', e.target.value)}
                                    className="mt-1 w-full border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                                    required
                                />
                                {errors.actual_start_at && <div className="text-red-600 text-sm mt-1">{errors.actual_start_at}</div>}
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700">実際の終了日時（※本登録・完了時に必須）</label>
                                <input
                                    type="datetime-local"
                                    value={data.actual_end_at}
                                    onChange={(e) => setData('actual_end_at', e.target.value)}
                                    className="mt-1 w-full border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                                />
                                {errors.actual_end_at && <div className="text-red-600 text-sm mt-1">{errors.actual_end_at}</div>}
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700">対応者</label>
                                <select
                                    value={data.host_id}
                                    onChange={(e) => setData('host_id', e.target.value)}
                                    className="mt-1 w-full border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                                    required
                                >
                                    <option value="">選択してください</option>
                                    {users.map((u) => (
                                        <option key={u.id} value={u.id}>
                                            {getUserDepartmentLabel(u, '部署なし')} - {u.name}
                                        </option>
                                    ))}
                                </select>
                                {errors.host_id && <div className="text-red-600 text-sm mt-1">{errors.host_id}</div>}
                            </div>

                            <div className="flex justify-end space-x-3 pt-4 border-t">
                                <button
                                    type="button"
                                    onClick={handleCloseModal}
                                    className="bg-gray-300 text-gray-700 px-4 py-2 rounded-md text-sm font-semibold hover:bg-gray-400 transition"
                                >
                                    キャンセル
                                </button>
                                <button
                                    type="button"
                                    onClick={handleDraftSubmit}
                                    disabled={processing}
                                    className="bg-yellow-600 text-white px-4 py-2 rounded-md text-sm font-semibold hover:bg-yellow-700 transition disabled:opacity-50"
                                >
                                    仮登録する
                                </button>
                                <button
                                    type="button"
                                    onClick={handleCompleteSubmit}
                                    disabled={processing}
                                    className="bg-indigo-600 text-white px-4 py-2 rounded-md text-sm font-semibold hover:bg-indigo-700 transition disabled:opacity-50"
                                >
                                    本登録（完了）する
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </AuthenticatedLayout>
    );
}