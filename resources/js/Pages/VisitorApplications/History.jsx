import React from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link } from '@inertiajs/react';

export default function History({ auth, applications = [], currentUserDepartment = null }) {
    const isAdmin = Number(auth?.user?.is_admin) === 1;
    const normalizedRole = String(auth?.user?.role || '').trim().toLowerCase();
    const allowedDeptRoles = ['class_b', 'class_k', 'class_na'];
    const isDeptViewer = allowedDeptRoles.includes(normalizedRole);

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

    const myDepartmentName = String(
        currentUserDepartment ||
        (typeof auth?.user?.department === 'string'
            ? auth.user.department
            : auth?.user?.department?.name || auth?.user?.department_name || '')
    ).trim();

    const visibleApplications = (applications || []).filter((app) => {
        if (isAdmin) {
            return true;
        }

        if (isDeptViewer) {
            const applicantDept = getUserDepartmentLabel(app.applicant, '');
            if (myDepartmentName && applicantDept) {
                return applicantDept === myDepartmentName;
            }
            if (auth?.user?.department_id != null && app.applicant?.department_id != null) {
                return Number(app.applicant.department_id) === Number(auth.user.department_id);
            }
            return Number(app.applicant_id) === Number(auth?.user?.id);
        }

        return Number(app.applicant_id) === Number(auth?.user?.id);
    });

    const formatDateTime = (dtStr) => {
        if (!dtStr) return '';
        const cleaned = dtStr.replace('T', ' ');
        return cleaned.length >= 16 ? cleaned.slice(0, 16) : cleaned;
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

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 w-full">
                    <h2 className="font-semibold text-xl text-gray-800 leading-tight">対応履歴確認（直近3ヶ月）</h2>
                    <div>
                        <Link
                            href={route('visitor-applications.index')}
                            className="bg-gray-600 text-white px-4 py-2 rounded-md text-sm font-semibold hover:bg-gray-700 transition"
                        >
                            入館申請一覧へ戻る
                        </Link>
                    </div>
                </div>
            }
        >
            <Head title="訪問者管理システム - 対応履歴" />

            <div className="py-12 w-full max-w-full mx-auto px-4 sm:px-6 lg:px-8">
                <div className="bg-white overflow-hidden shadow-sm sm:rounded-lg p-6 w-full">
                    <h3 className="text-lg font-bold text-gray-700 mb-2">完了した対応の履歴</h3>
                    <p className="text-xs text-gray-500 mb-4">※過去3ヶ月間に対応が完了した訪問申請の一覧です。</p>

                    {visibleApplications.length === 0 ? (
                        <p className="text-gray-500 text-center py-6">該当する対応履歴はありません。</p>
                    ) : (
                        <div className="overflow-x-auto w-full">
                            <table className="min-w-full divide-y divide-gray-200">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">来訪日時（実績）</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">セキュリティエリア</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">入室先 部署名</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">来訪者所属会社</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">来訪者</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">連絡先</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">操作</th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-gray-200">
                                    {visibleApplications.map((app) => (
                                        <tr key={app.id} className="hover:bg-gray-50 transition">
                                            <td className="px-4 py-4 text-sm text-gray-900 whitespace-nowrap">
                                                <div className="text-xs text-indigo-700 font-semibold space-y-0.5">
                                                    <div>開始: {formatDateTime(app.actual_start_at)}</div>
                                                    <div>終了: {formatDateTime(app.actual_end_at)}</div>
                                                </div>
                                                <div className="text-[11px] text-gray-400 mt-1">
                                                    (予定: {formatDateTime(app.start_at).slice(5, 16)} 〜 {formatDateTime(app.end_at).slice(5, 16)})
                                                </div>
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
                                            <td className="px-4 py-4 text-sm font-medium whitespace-nowrap">
                                                <Link
                                                    href={route('visitor-applications.edit', app.id)}
                                                    className="text-indigo-600 hover:text-indigo-900"
                                                >
                                                    詳細
                                                </Link>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        </AuthenticatedLayout>
    );
}