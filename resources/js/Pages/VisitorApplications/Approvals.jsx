import React, { useState } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, useForm } from '@inertiajs/react';

export default function Approvals({ auth, pendingApplications }) {
    // 承認・却下モーダルやインラインフォームの状態管理
    const [selectedApp, setSelectedApp] = useState(null);
    const [actionType, setActionType] = useState('approved'); // 'approved' or 'rejected'
    
    const { data, setData, post, processing, reset, errors } = useForm({
        status: 'approved',
        comment: '',
    });

    const handleOpenModal = (app, type) => {
        setSelectedApp(app);
        setActionType(type);
        setData({
            status: type,
            comment: '',
        });
    };

    const handleCloseModal = () => {
        setSelectedApp(null);
        reset();
    };

    const handleSubmitAction = (e) => {
        e.preventDefault();
        if (!selectedApp) return;

        post(route('visitor-applications.process-approval', selectedApp.id), {
            onSuccess: () => {
                handleCloseModal();
            },
        });
    };

    // ステータス日本語変換
    const translateStatus = (status) => {
        switch (status) {
            case 'approved': return '承認済';
            case 'pending': return '承認待ち';
            case 'rejected': return '却下';
            default: return status;
        }
    };

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={
                <div className="flex justify-between items-center w-full">
                    <h2 className="font-semibold text-xl text-gray-800 leading-tight">承認タスク確認</h2>
                </div>
            }
        >
            <Head title="承認タスク確認" />

            <div className="py-12 max-w-7xl mx-auto sm:px-6 lg:px-8">
                    <Link
                        href={route('visitor-applications.index')}
                        className="bg-gray-600 text-white px-4 py-2 rounded-md text-sm font-semibold hover:bg-gray-700 transition"
                    >
                        一覧に戻る
                    </Link>
                <div className="bg-white overflow-hidden shadow-sm sm:rounded-lg p-6">
                    <h3 className="text-lg font-bold text-gray-700 mb-4">承認待ちの訪問申請一覧</h3>

                    {pendingApplications.length === 0 ? (
                        <p className="text-gray-500 text-center py-6">現在、対応すべき承認待ちの申請はありません。</p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-gray-200">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">来訪日時</th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">会社名 / 訪問者数</th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">入室エリア / 部屋</th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">申請者 / 対応予定者</th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">アクション</th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-gray-200">
                                    {pendingApplications.map((app) => (
                                        <tr key={app.id}>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                                {app.start_at} 〜 <br />{app.end_at}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                                {app.company_name}
                                                <div className="text-xs text-gray-500">
                                                    来訪者数: {app.visitors ? app.visitors.length : 0}名
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                                エリア {app.security_area}
                                                <div className="text-xs text-gray-400">{app.room_name}</div>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                                申請者: {app.applicant?.name} <br />
                                                対応者: {app.host?.name}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm font-medium space-x-2">
                                                <button
                                                    onClick={() => handleOpenModal(app, 'approved')}
                                                    className="bg-green-600 text-white px-3 py-1 rounded text-xs hover:bg-green-700 transition"
                                                >
                                                    承認
                                                </button>
                                                <button
                                                    onClick={() => handleOpenModal(app, 'rejected')}
                                                    className="bg-red-600 text-white px-3 py-1 rounded text-xs hover:bg-red-700 transition"
                                                >
                                                    却下
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>

            {/* 承認・却下コメント入力モーダル */}
            {selectedApp && (
                <div className="fixed inset-0 bg-gray-500 bg-opacity-75 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg p-6 max-w-md w-full shadow-xl">
                        <h3 className="text-lg font-bold text-gray-900 mb-4">
                            申請 #{selectedApp.id} の{actionType === 'approved' ? '承認' : '却下'}処理
                        </h3>
                        <form onSubmit={handleSubmitAction}>
                            <div className="mb-4">
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    コメント（任意）
                                </label>
                                <textarea
                                    value={data.comment}
                                    onChange={(e) => setData('comment', e.target.value)}
                                    className="w-full border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                                    rows="3"
                                    placeholder="コメントを入力してください..."
                                ></textarea>
                                {errors.comment && <div className="text-red-600 text-sm mt-1">{errors.comment}</div>}
                            </div>
                            <div className="flex justify-end space-x-3">
                                <button
                                    type="button"
                                    onClick={handleCloseModal}
                                    className="bg-gray-300 text-gray-700 px-4 py-2 rounded-md text-sm font-semibold hover:bg-gray-400 transition"
                                >
                                    キャンセル
                                </button>
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className={`px-4 py-2 rounded-md text-sm font-semibold text-white transition ${
                                        actionType === 'approved' ? 'bg-green-600 hover:bg-green-700' : 'bg-red-600 hover:bg-red-700'
                                    }`}
                                >
                                    {actionType === 'approved' ? '承認を実行する' : '却下を実行する'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </AuthenticatedLayout>
    );
}