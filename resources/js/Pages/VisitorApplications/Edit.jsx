import React, { useMemo, useState } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, useForm, Link } from '@inertiajs/react';

export default function Edit({
    auth,
    application,
    users,
    securityAreas = [],
    meetingRooms = [],
    currentUserDepartment = null,
    bookedSlots = [],
    conferenceRoomReservations = [],
}) {
    const [submitWarning, setSubmitWarning] = useState('');

    const isAdmin = Number(auth?.user?.is_admin) === 1;
    const userDeptId = auth?.user?.department_id;

    const rawUserDeptName =
        currentUserDepartment ||
        (typeof auth?.user?.department === 'string'
            ? auth.user.department
            : auth?.user?.department?.name || auth?.user?.department_name || '');
    const userDeptName = String(rawUserDeptName || '').trim();

    const isLocationAccessible = (securityLevel, department) => {
        if (isAdmin) return true;
        const level = String(securityLevel || '').trim().toUpperCase();
        const dept = String(department || '').trim();
        if (level === 'A') return true;
        return userDeptName !== '' && dept === userDeptName;
    };

    const combinedRooms = useMemo(() => {
        const areaItems = (securityAreas || [])
            .filter((area) => isLocationAccessible(area.security_level || area.code || 'A', area.department))
            .map((area) => ({
                key: `area-${area.id}`,
                source: 'area',
                code: String(area.security_level || area.code || 'A').trim().toUpperCase(),
                name: area.name,
                detail: [area.department, area.area, area.description].filter(Boolean).join(' / '),
            }));

        const roomItems = (meetingRooms || [])
            .filter((room) => isLocationAccessible(room.security_level || 'B', room.department))
            .map((room) => ({
                key: `room-${room.id}`,
                source: 'meeting_room',
                code: String(room.security_level || 'B').trim().toUpperCase(),
                name: room.name,
                detail: [
                    '会議室',
                    room.department,
                    room.area,
                    room.capacity ? `定員${room.capacity}名` : null,
                ].filter(Boolean).join(' / '),
            }));

        return [...areaItems, ...roomItems];
    }, [securityAreas, meetingRooms, isAdmin, userDeptName]);

    const areaCodes = useMemo(() => {
        const codes = combinedRooms.map((item) => item.code).filter(Boolean);
        if (application?.security_area && !codes.includes(String(application.security_area).trim().toUpperCase())) {
            codes.unshift(String(application.security_area).trim().toUpperCase());
        }
        return codes.length > 0 ? Array.from(new Set(codes)) : ['A'];
    }, [combinedRooms, application?.security_area]);

    const { data, setData, put, processing, errors } = useForm({
        host_id: application.host_id || '',
        start_at: application.start_at ? application.start_at.replace(' ', 'T').slice(0, 16) : '',
        end_at: application.end_at ? application.end_at.replace(' ', 'T').slice(0, 16) : '',
        actual_start_at: application.actual_start_at ? application.actual_start_at.replace(' ', 'T').slice(0, 16) : '',
        actual_end_at: application.actual_end_at ? application.actual_end_at.replace(' ', 'T').slice(0, 16) : '',
        security_area: String(application.security_area || areaCodes[0] || 'A').trim().toUpperCase(),
        room_name: application.room_name || '',
        company_name: application.company_name || '',
        visitors: application.visitors && application.visitors.length > 0
            ? application.visitors.map(v => ({ name: v.name, phone: v.phone, transportation: v.transportation }))
            : [{ name: '', phone: '', transportation: 'train' }]
    });

    const getDepartmentLabel = (department, fallback = '部署なし') => {
        if (!department) {
            return fallback;
        }
        if (typeof department === 'string') {
            return department.trim() || fallback;
        }
        return (department.name || '').trim() || fallback;
    };

    const matchedUsers = (users || []).filter((u) => {
        if (Number(u.id) === Number(data.host_id)) {
            return true;
        }
        const uDeptName =
            typeof u.department === 'string'
                ? u.department.trim()
                : (u.department?.name || '').trim();

        if (userDeptName && uDeptName) {
            return uDeptName === userDeptName;
        }
        if (userDeptId != null && u.department_id != null) {
            return Number(u.department_id) === Number(userDeptId);
        }
        return false;
    });

    const availableUsers = isAdmin
        ? (users || [])
        : (userDeptName || userDeptId != null ? matchedUsers : (users || []));

    const availableRooms = useMemo(() => {
        return combinedRooms.filter((item) => item.code === data.security_area);
    }, [combinedRooms, data.security_area]);

    const formatSlotLabel = (slot) => {
        const s = (slot.start_at || '').replace('T', ' ').slice(0, 16);
        const e = (slot.end_at || '').replace('T', ' ').slice(0, 16);
        return e ? `${s} 〜 ${e}` : s;
    };

    // 会議室予約管理（Conference_room.reservations）との重複を部屋名ごとに抽出
    const conflictingConferenceMap = useMemo(() => {
        const map = new Map();
        if (!data.start_at) {
            return map;
        }

        const newStartMs = new Date(data.start_at).getTime();
        const newEndMs = data.end_at ? new Date(data.end_at).getTime() : newStartMs;

        if (Number.isNaN(newStartMs) || Number.isNaN(newEndMs)) {
            return map;
        }

        (conferenceRoomReservations || []).forEach((res) => {
            const cleanRoom = String(res.room_name || '').trim();
            if (!cleanRoom || !res.start_at) return;

            const resStartMs = new Date(res.start_at).getTime();
            const resEndMs = res.end_at ? new Date(res.end_at).getTime() : resStartMs;

            if (Number.isNaN(resStartMs) || Number.isNaN(resEndMs)) return;

            const overlaps = resStartMs < newEndMs && resEndMs > newStartMs;
            if (overlaps) {
                const list = map.get(cleanRoom) || [];
                list.push(res);
                map.set(cleanRoom, list);
            }
        });

        return map;
    }, [data.start_at, data.end_at, conferenceRoomReservations]);

    // 既存の入館申請側予約重複
    const conflictingRoomsMap = useMemo(() => {
        const map = new Map();
        if (!data.start_at) {
            return map;
        }

        const newStartMs = new Date(data.start_at).getTime();
        const newEndMs = data.end_at ? new Date(data.end_at).getTime() : newStartMs;

        if (Number.isNaN(newStartMs) || Number.isNaN(newEndMs)) {
            return map;
        }

        (bookedSlots || []).forEach((slot) => {
            const cleanRoom = String(slot.room_name || '').trim();
            if (!cleanRoom || !slot.start_at) return;

            const slotStartMs = new Date(slot.start_at).getTime();
            const slotEndMs = slot.end_at ? new Date(slot.end_at).getTime() : slotStartMs;

            if (Number.isNaN(slotStartMs) || Number.isNaN(slotEndMs)) return;

            const overlaps = slotStartMs < newEndMs && slotEndMs > newStartMs;
            if (overlaps) {
                const list = map.get(cleanRoom) || [];
                list.push(slot);
                map.set(cleanRoom, list);
            }
        });

        return map;
    }, [data.start_at, data.end_at, bookedSlots]);

    const cleanSelectedRoom = String(data.room_name || '').trim();
    const selectedConferenceConflicts = cleanSelectedRoom
        ? (conflictingConferenceMap.get(cleanSelectedRoom) || [])
        : [];
    const selectedRoomConflicts = cleanSelectedRoom
        ? (conflictingRoomsMap.get(cleanSelectedRoom) || [])
        : [];
    const hasAnyConflict = selectedConferenceConflicts.length > 0 || selectedRoomConflicts.length > 0;

    const addVisitor = () => {
        setData('visitors', [...data.visitors, { name: '', phone: '', transportation: 'train' }]);
    };

    const removeVisitor = (index) => {
        const list = [...data.visitors];
        list.splice(index, 1);
        setData('visitors', list);
    };

    const handleVisitorChange = (index, field, value) => {
        const list = [...data.visitors];
        list[index][field] = value;
        setData('visitors', list);
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        setSubmitWarning('');

        if (selectedConferenceConflicts.length > 0) {
            const detail = selectedConferenceConflicts
                .map((r) => `${formatSlotLabel(r)}${r.title ? `（${r.title}）` : ''}`)
                .join('、');
            const message = `会議室予約管理（全予約状況一覧）にて、選択された「${data.room_name}」は該当時間帯（${detail}）に既に予約が入っています。日時または場所を変更してください。`;
            setSubmitWarning(message);
            alert(message);
            return;
        }

        if (selectedRoomConflicts.length > 0) {
            const message = '選択した時間帯に既に予約が入っている部屋のため更新できません。別の部屋または時間帯を選択してください。';
            setSubmitWarning(message);
            alert(message);
            return;
        }

        put(route('visitor-applications.update', application.id));
    };

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={
                <div className="flex justify-between items-center w-full">
                    <h2 className="font-semibold text-xl text-gray-800 leading-tight">訪問者申請編集</h2>
                </div>
            }
        >
            <Head title="訪問者申請編集" />

            <div className="py-12 max-w-7xl mx-auto sm:px-6 lg:px-8">
                <form onSubmit={handleSubmit} className="bg-white p-6 rounded-lg shadow space-y-6">
                    <Link
                        href={route('visitor-applications.index')}
                        className="bg-gray-600 text-white px-4 py-2 rounded-md text-sm font-semibold hover:bg-gray-700 transition"
                    >
                        一覧に戻る
                    </Link>

                    {submitWarning && (
                        <div className="p-4 rounded-md bg-red-50 border border-red-300 text-red-800 text-sm font-semibold">
                            {submitWarning}
                        </div>
                    )}

                    {/* 日時選択（予定） */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700">来訪開始日時 (予定)</label>
                            <input
                                type="datetime-local"
                                value={data.start_at}
                                onChange={e => {
                                    setSubmitWarning('');
                                    setData('start_at', e.target.value);
                                }}
                                className="mt-1 w-full border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                                required
                            />
                            {errors.start_at && <div className="text-red-600 text-sm mt-1">{errors.start_at}</div>}
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700">来訪終了日時 (予定)</label>
                            <input
                                type="datetime-local"
                                value={data.end_at}
                                onChange={e => {
                                    setSubmitWarning('');
                                    setData('end_at', e.target.value);
                                }}
                                className="mt-1 w-full border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                                required
                            />
                            {errors.end_at && <div className="text-red-600 text-sm mt-1">{errors.end_at}</div>}
                        </div>
                    </div>

                    {/* 日時選択（実績） */}
                    <div className="grid grid-cols-2 gap-4 p-4 bg-indigo-50/50 rounded-lg border border-indigo-100">
                        <div>
                            <label className="block text-sm font-medium text-indigo-900">実際の開始日時 (実績)</label>
                            <input
                                type="datetime-local"
                                value={data.actual_start_at}
                                onChange={e => setData('actual_start_at', e.target.value)}
                                className="mt-1 w-full border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                            />
                            {errors.actual_start_at && <div className="text-red-600 text-sm mt-1">{errors.actual_start_at}</div>}
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-indigo-900">
                                実際の終了日時 (実績) <span className="text-xs text-gray-500 font-normal">※空にすると進行中へ戻ります</span>
                            </label>
                            <input
                                type="datetime-local"
                                value={data.actual_end_at}
                                onChange={e => setData('actual_end_at', e.target.value)}
                                className="mt-1 w-full border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                            />
                            {errors.actual_end_at && <div className="text-red-600 text-sm mt-1">{errors.actual_end_at}</div>}
                        </div>
                    </div>

                    {/* セキュリティエリア選択 */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700">セキュリティエリア</label>
                        <select
                            value={data.security_area}
                            onChange={e => {
                                const newCode = e.target.value;
                                setSubmitWarning('');
                                setData(data => ({
                                    ...data,
                                    security_area: newCode,
                                    room_name: ''
                                }));
                            }}
                            className="mt-1 w-full border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                        >
                            {areaCodes.map(code => (
                                <option key={code} value={code}>
                                    エリア {code} {code === 'A' ? '(一般的な来訪者エリア)' : ''}
                                </option>
                            ))}
                        </select>
                        {errors.security_area && <div className="text-red-600 text-sm mt-1">{errors.security_area}</div>}
                    </div>

                    {/* 代表者所属・入室場所 */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700">来訪者所属会社名 (代表者所属)</label>
                            <input
                                type="text"
                                value={data.company_name}
                                onChange={e => setData('company_name', e.target.value)}
                                className="mt-1 w-full border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                                required
                            />
                            {errors.company_name && <div className="text-red-600 text-sm mt-1">{errors.company_name}</div>}
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700">入室先 部屋名</label>
                            <select
                                value={data.room_name}
                                onChange={e => {
                                    setSubmitWarning('');
                                    setData('room_name', e.target.value);
                                }}
                                className="mt-1 w-full border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                                required
                            >
                                <option value="">-- 部屋を選択してください --</option>
                                {availableRooms.map(room => {
                                    const cleanName = String(room.name || '').trim();
                                    const isBooked = conflictingRoomsMap.has(cleanName) || conflictingConferenceMap.has(cleanName);
                                    return (
                                        <option key={room.key} value={room.name} disabled={isBooked}>
                                            {room.name} {room.detail ? `(${room.detail})` : ''} {isBooked ? '【この時間帯は予約済】' : ''}
                                        </option>
                                    );
                                })}
                            </select>
                            {selectedConferenceConflicts.length > 0 && (
                                <div className="text-red-600 text-xs mt-1 font-medium">
                                    ※会議室予約管理に該当時間帯（{selectedConferenceConflicts.map(formatSlotLabel).join('、')}）の予約があります。
                                </div>
                            )}
                            {selectedRoomConflicts.length > 0 && (
                                <div className="text-red-600 text-xs mt-1 font-medium">
                                    ※選択中の部屋は指定時間帯（{selectedRoomConflicts.map(formatSlotLabel).join('、')}）に既に入館申請の予約が入っています。
                                </div>
                            )}
                            {errors.room_name && <div className="text-red-600 text-sm mt-1">{errors.room_name}</div>}
                        </div>
                    </div>

                    {/* 対応予定者選択 */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700">対応予定者</label>
                        <select
                            value={data.host_id}
                            onChange={e => setData('host_id', e.target.value)}
                            className="mt-1 w-full border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                            required
                        >
                            <option value="">選択してください</option>
                            {availableUsers.map(u => (
                                <option key={u.id} value={u.id}>
                                    {getDepartmentLabel(u.department, '部署なし')} - {u.name}
                                </option>
                            ))}
                        </select>
                        {!isAdmin && !userDeptName && userDeptId == null && (
                            <div className="text-amber-600 text-xs mt-1">
                                ※ログインユーザーの部署情報が未設定のため、全候補を表示しています。
                            </div>
                        )}
                        {errors.host_id && <div className="text-red-600 text-sm mt-1">{errors.host_id}</div>}
                    </div>

                    {/* 来訪者詳細 */}
                    <div className="border-t pt-4">
                        <div className="flex justify-between items-center mb-2">
                            <h3 className="font-bold text-gray-700">来訪者</h3>
                            <button type="button" onClick={addVisitor} className="bg-green-600 text-white px-3 py-1 rounded text-sm hover:bg-green-700 transition">+ 来訪者を追加</button>
                        </div>
                        {data.visitors.map((visitor, idx) => (
                            <div key={idx} className="flex gap-2 mb-2 items-center">
                                <input
                                    type="text"
                                    placeholder="氏名"
                                    value={visitor.name}
                                    onChange={e => handleVisitorChange(idx, 'name', e.target.value)}
                                    className="border-gray-300 rounded-md flex-1 shadow-sm"
                                    required
                                />
                                <input
                                    type="tel"
                                    placeholder="電話番号"
                                    value={visitor.phone}
                                    onChange={e => handleVisitorChange(idx, 'phone', e.target.value)}
                                    className="border-gray-300 rounded-md flex-1 shadow-sm"
                                    required
                                />
                                <select
                                    value={visitor.transportation}
                                    onChange={e => handleVisitorChange(idx, 'transportation', e.target.value)}
                                    className="border-gray-300 rounded-md shadow-sm"
                                >
                                    <option value="train">電車</option>
                                    <option value="bus">バス</option>
                                    <option value="taxi">タクシー</option>
                                    <option value="car">車</option>
                                    <option value="walk">徒歩</option>
                                </select>
                                {data.visitors.length > 1 && (
                                    <button type="button" onClick={() => removeVisitor(idx)} className="text-red-600 px-2 hover:text-red-800 font-semibold">削除</button>
                                )}
                            </div>
                        ))}
                    </div>

                    <button
                        type="submit"
                        disabled={processing || hasAnyConflict}
                        className="w-full bg-indigo-600 text-white py-2 rounded-md font-bold hover:bg-indigo-700 transition disabled:opacity-50 shadow"
                    >
                        更新する
                    </button>
                </form>
            </div>
        </AuthenticatedLayout>
    );
}
