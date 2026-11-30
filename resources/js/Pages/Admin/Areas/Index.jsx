import React, { useMemo, useRef, useState } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';

const PER_PAGE = 10;

function buildPaginationItems(currentPage, totalPages) {
    if (totalPages <= 5) {
        return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    if (currentPage <= 3) {
        return [1, 2, 3, 'ellipsis', totalPages];
    }

    if (currentPage >= totalPages - 2) {
        return [1, 'ellipsis', totalPages - 2, totalPages - 1, totalPages];
    }

    return [1, 'ellipsis', currentPage - 1, currentPage, currentPage + 1, 'ellipsis', totalPages];
}

function PaginationBar({ currentPage, totalPages, totalItems, onPageChange }) {
    if (totalItems === 0 || totalPages <= 1) {
        return null;
    }

    const items = buildPaginationItems(currentPage, totalPages);
    const startItem = (currentPage - 1) * PER_PAGE + 1;
    const endItem = Math.min(currentPage * PER_PAGE, totalItems);

    return (
        <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-4 border-t border-gray-200">
            <div className="text-xs text-gray-500">
                全 {totalItems} 件中 {startItem} 〜 {endItem} 件を表示（{currentPage} / {totalPages} ページ）
            </div>

            <nav className="inline-flex items-center space-x-1" aria-label="ページネーション">
                <button
                    type="button"
                    onClick={() => onPageChange(Math.max(1, currentPage - 1))}
                    disabled={currentPage === 1}
                    aria-label="前のページ"
                    className="px-2.5 py-1.5 text-sm font-medium rounded-md border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition"
                >
                    &lt;
                </button>

                {items.map((item, idx) => {
                    if (item === 'ellipsis') {
                        return (
                            <span
                                key={`ellipsis-${idx}`}
                                className="px-2 py-1.5 text-sm text-gray-500 select-none"
                            >
                                …
                            </span>
                        );
                    }

                    const isCurrent = item === currentPage;
                    return (
                        <button
                            key={item}
                            type="button"
                            onClick={() => onPageChange(item)}
                            aria-current={isCurrent ? 'page' : undefined}
                            className={`px-3 py-1.5 text-sm font-medium rounded-md border transition ${
                                isCurrent
                                    ? 'border-indigo-600 bg-indigo-600 text-white'
                                    : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                            }`}
                        >
                            {item}
                        </button>
                    );
                })}

                <button
                    type="button"
                    onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
                    disabled={currentPage === totalPages}
                    aria-label="次のページ"
                    className="px-2.5 py-1.5 text-sm font-medium rounded-md border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition"
                >
                    &gt;
                </button>
            </nav>
        </div>
    );
}

export default function AreaIndex({ auth, areas = [], meetingRooms = [] }) {
    const { flash, errors } = usePage().props;
    const [activeTab, setActiveTab] = useState('areas'); // 'areas' | 'rooms'
    const [areaPage, setAreaPage] = useState(1);
    const [roomPage, setRoomPage] = useState(1);
    const [importing, setImporting] = useState(false);
    const fileInputRef = useRef(null);
    const { delete: destroy } = useForm();

    const areaTotalPages = Math.max(1, Math.ceil(areas.length / PER_PAGE));
    const roomTotalPages = Math.max(1, Math.ceil(meetingRooms.length / PER_PAGE));

    const safeAreaPage = Math.min(areaPage, areaTotalPages);
    const safeRoomPage = Math.min(roomPage, roomTotalPages);

    const paginatedAreas = useMemo(() => {
        const start = (safeAreaPage - 1) * PER_PAGE;
        return areas.slice(start, start + PER_PAGE);
    }, [areas, safeAreaPage]);

    const paginatedRooms = useMemo(() => {
        const start = (safeRoomPage - 1) * PER_PAGE;
        return meetingRooms.slice(start, start + PER_PAGE);
    }, [meetingRooms, safeRoomPage]);

    const handleDelete = (id, name) => {
        if (confirm(`本当にセキュリティエリア「${name}」を削除しますか？`)) {
            destroy(route('admin.areas.destroy', id));
        }
    };

    const handleImportClick = () => {
        fileInputRef.current?.click();
    };

    const handleImportFileChange = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setImporting(true);
        router.post(
            route('admin.areas.import'),
            { file },
            {
                forceFormData: true,
                preserveScroll: true,
                onSuccess: () => {
                    setAreaPage(1);
                },
                onFinish: () => {
                    setImporting(false);
                    if (fileInputRef.current) {
                        fileInputRef.current.value = '';
                    }
                },
            }
        );
    };

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={
                <div className="flex justify-between items-center">
                    <h2 className="font-semibold text-xl text-gray-800 leading-tight">エリア管理</h2>
                </div>
            }
        >
            <Head title="エリア管理" />

            <div className="py-12 max-w-7xl mx-auto sm:px-6 lg:px-8 w-full space-y-6">
                {/* 上部ナビゲーション（管理者メニューに戻る） */}
                <div className="flex justify-end w-full">
                    <Link
                        href={route('admin.index')}
                        className="bg-gray-600 text-white px-4 py-2 rounded-md text-sm font-semibold hover:bg-gray-700 transition"
                    >
                        管理者メニューに戻る
                    </Link>
                </div>

                {/* 通知メッセージ */}
                {flash?.success && (
                    <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-md text-sm font-medium">
                        {flash.success}
                    </div>
                )}
                {errors?.file && (
                    <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-md text-sm font-medium">
                        {errors.file}
                    </div>
                )}

                {/* タブ切り替えバー */}
                <div className="border-b border-gray-200">
                    <nav className="-mb-px flex space-x-8" aria-label="Tabs">
                        <button
                            type="button"
                            onClick={() => setActiveTab('areas')}
                            className={`whitespace-nowrap py-3 px-1 border-b-2 font-medium text-sm transition ${
                                activeTab === 'areas'
                                    ? 'border-indigo-500 text-indigo-600'
                                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                            }`}
                        >
                            セキュリティエリア一覧
                            <span
                                className={`ml-2 py-0.5 px-2 rounded-full text-xs ${
                                    activeTab === 'areas'
                                        ? 'bg-indigo-100 text-indigo-600'
                                        : 'bg-gray-100 text-gray-600'
                                }`}
                            >
                                {areas.length}
                            </span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setActiveTab('rooms')}
                            className={`whitespace-nowrap py-3 px-1 border-b-2 font-medium text-sm transition ${
                                activeTab === 'rooms'
                                    ? 'border-indigo-500 text-indigo-600'
                                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                            }`}
                        >
                            会議室マスタ連携（参照）
                            <span
                                className={`ml-2 py-0.5 px-2 rounded-full text-xs ${
                                    activeTab === 'rooms'
                                        ? 'bg-indigo-100 text-indigo-600'
                                        : 'bg-gray-100 text-gray-600'
                                }`}
                            >
                                {meetingRooms.length}
                            </span>
                        </button>
                    </nav>
                </div>

                {/* タブ1: 独自のセキュリティエリア（security_areas） */}
                {activeTab === 'areas' && (
                    <div className="bg-white overflow-hidden shadow-sm sm:rounded-lg p-6">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                            <h3 className="text-lg font-bold text-gray-700">セキュリティエリア一覧</h3>
                            <div className="flex flex-wrap items-center gap-2">
                                <a
                                    href={route('admin.areas.export')}
                                    className="bg-emerald-600 text-white px-4 py-2 rounded-md text-sm font-semibold hover:bg-emerald-700 transition"
                                >
                                    Export
                                </a>

                                <button
                                    type="button"
                                    onClick={handleImportClick}
                                    disabled={importing}
                                    className="bg-amber-600 text-white px-4 py-2 rounded-md text-sm font-semibold hover:bg-amber-700 transition disabled:opacity-50"
                                >
                                    {importing ? 'Import中...' : 'Import'}
                                </button>

                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept=".csv,text/csv"
                                    onChange={handleImportFileChange}
                                    className="hidden"
                                />

                                <Link
                                    href={route('admin.areas.create')}
                                    className="bg-indigo-600 text-white px-4 py-2 rounded-md text-sm font-semibold hover:bg-indigo-700 transition"
                                >
                                    新規エリア登録
                                </Link>
                            </div>
                        </div>

                        {paginatedAreas.length === 0 ? (
                            <p className="text-gray-500 text-center py-6">登録されているセキュリティエリアはありません。</p>
                        ) : (
                            <>
                                <div className="overflow-x-auto">
                                    <table className="min-w-full divide-y divide-gray-200">
                                        <thead className="bg-gray-50">
                                            <tr>
                                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">セキュリティレベル</th>
                                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">部署</th>
                                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">エリア</th>
                                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">名称</th>
                                                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">操作</th>
                                            </tr>
                                        </thead>
                                        <tbody className="bg-white divide-y divide-gray-200">
                                            {paginatedAreas.map((area) => (
                                                <tr key={area.id}>
                                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                                                        {area.security_level || area.code || '—'}
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                                                        {area.department || '—'}
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                                                        {area.area || '—'}
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                                                        {area.name}
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium space-x-2">
                                                        <Link
                                                            href={route('admin.areas.edit', area.id)}
                                                            className="text-indigo-600 hover:text-indigo-900"
                                                        >
                                                            編集
                                                        </Link>
                                                        <button
                                                            onClick={() => handleDelete(area.id, area.name)}
                                                            className="text-red-600 hover:text-red-900"
                                                        >
                                                            削除
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>

                                <PaginationBar
                                    currentPage={safeAreaPage}
                                    totalPages={areaTotalPages}
                                    totalItems={areas.length}
                                    onPageChange={setAreaPage}
                                />
                            </>
                        )}
                    </div>
                )}

                {/* タブ2: 会議室予約管理の会議室マスタ（Conference_room.meeting_rooms） */}
                {activeTab === 'rooms' && (
                    <div className="bg-white overflow-hidden shadow-sm sm:rounded-lg p-6">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-lg font-bold text-gray-700">会議室マスタ連携（参照）</h3>
                            <span className="text-xs text-gray-500">※ 会議室予約管理DBの情報を参照表示</span>
                        </div>

                        {paginatedRooms.length === 0 ? (
                            <p className="text-gray-500 text-center py-6">連携対象の会議室データはありません。</p>
                        ) : (
                            <>
                                <div className="overflow-x-auto">
                                    <table className="min-w-full divide-y divide-gray-200">
                                        <thead className="bg-gray-50">
                                            <tr>
                                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">セキュリティレベル</th>
                                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">部署</th>
                                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">エリア</th>
                                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">会議室名</th>
                                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">定員</th>
                                            </tr>
                                        </thead>
                                        <tbody className="bg-white divide-y divide-gray-200">
                                            {paginatedRooms.map((room) => (
                                                <tr key={room.id}>
                                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                                                        {room.security_level || '—'}
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                                                        {room.department || '—'}
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                                                        {room.area || '—'}
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                                                        {room.name}
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                                                        {room.capacity}名
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>

                                <PaginationBar
                                    currentPage={safeRoomPage}
                                    totalPages={roomTotalPages}
                                    totalItems={meetingRooms.length}
                                    onPageChange={setRoomPage}
                                />
                            </>
                        )}
                    </div>
                )}
            </div>
        </AuthenticatedLayout>
    );
}