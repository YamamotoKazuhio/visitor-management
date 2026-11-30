import React from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, useForm } from '@inertiajs/react';

const SECURITY_LEVEL_OPTIONS = [
    { value: 'A', label: 'A（一般的な来訪者エリア / 応接・集会・食堂等）' },
    { value: 'B', label: 'B（各部署 執務室・会議室エリア）' },
    { value: 'C', label: 'C（管理・研究・開発・製造エリア）' },
    { value: 'D', label: 'D（役員室・サーバー室・ネットワーク室等）' },
];

const DEPARTMENT_OPTIONS = [
    '総務部',
    '営業部',
    '開発部',
    '製造部',
    'システム部',
];

const AREA_OPTIONS = [
    '本館',
    '開発棟',
    '製造棟',
];

export default function AreaEdit({ auth, area }) {
    const initialLevel = area.security_level || area.code || 'B';

    const { data, setData, put, processing, errors } = useForm({
        code: area.code || initialLevel,
        security_level: initialLevel,
        department: area.department || '',
        area: area.area || '',
        name: area.name || '',
        description: area.description || '',
    });

    const handleSecurityLevelChange = (value) => {
        setData((prev) => ({
            ...prev,
            security_level: value,
            code: value,
        }));
    };

    const submit = (e) => {
        e.preventDefault();
        put(route('admin.areas.update', area.id));
    };

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={
                <div className="flex justify-between items-center">
                    <h2 className="font-semibold text-xl text-gray-800 leading-tight">エリア情報編集</h2>
                </div>
            }
        >
            <Head title="エリア情報編集" />

            <div className="py-12 max-w-4xl mx-auto sm:px-6 lg:px-8 space-y-4">
                <div className="flex justify-end">
                    <Link
                        href={route('admin.areas.index')}
                        className="bg-gray-600 text-white px-4 py-2 rounded-md text-sm font-semibold hover:bg-gray-700 transition"
                    >
                        エリア一覧に戻る
                    </Link>
                </div>

                <div className="bg-white overflow-hidden shadow-sm sm:rounded-lg p-6">
                    <form onSubmit={submit} className="space-y-6">
                        {/* セキュリティレベル */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700">セキュリティレベル</label>
                            <select
                                value={data.security_level}
                                onChange={(e) => handleSecurityLevelChange(e.target.value)}
                                className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                            >
                                {SECURITY_LEVEL_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                    </option>
                                ))}
                            </select>
                            {errors.security_level && (
                                <div className="text-red-600 text-sm mt-1">{errors.security_level}</div>
                            )}
                            {errors.code && (
                                <div className="text-red-600 text-sm mt-1">{errors.code}</div>
                            )}
                        </div>

                        {/* 部署 */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700">部署</label>
                            <input
                                type="text"
                                list="department-options"
                                value={data.department}
                                onChange={(e) => setData('department', e.target.value)}
                                className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                                placeholder="例: 総務部、システム部"
                            />
                            <datalist id="department-options">
                                {DEPARTMENT_OPTIONS.map((dept) => (
                                    <option key={dept} value={dept} />
                                ))}
                            </datalist>
                            {errors.department && (
                                <div className="text-red-600 text-sm mt-1">{errors.department}</div>
                            )}
                        </div>

                        {/* エリア */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700">エリア</label>
                            <input
                                type="text"
                                list="area-options"
                                value={data.area}
                                onChange={(e) => setData('area', e.target.value)}
                                className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                                placeholder="例: 本館、開発棟、製造棟"
                            />
                            <datalist id="area-options">
                                {AREA_OPTIONS.map((item) => (
                                    <option key={item} value={item} />
                                ))}
                            </datalist>
                            {errors.area && (
                                <div className="text-red-600 text-sm mt-1">{errors.area}</div>
                            )}
                        </div>

                        {/* 名称 */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700">名称</label>
                            <input
                                type="text"
                                value={data.name}
                                onChange={(e) => setData('name', e.target.value)}
                                className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                            />
                            {errors.name && (
                                <div className="text-red-600 text-sm mt-1">{errors.name}</div>
                            )}
                        </div>

                        {/* 説明・詳細 */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700">説明・詳細</label>
                            <textarea
                                value={data.description}
                                onChange={(e) => setData('description', e.target.value)}
                                rows="4"
                                className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                            />
                            {errors.description && (
                                <div className="text-red-600 text-sm mt-1">{errors.description}</div>
                            )}
                        </div>

                        {/* ボタン類 */}
                        <div className="flex justify-end space-x-3 pt-4 border-t">
                            <Link
                                href={route('admin.areas.index')}
                                className="bg-gray-300 text-gray-700 px-4 py-2 rounded-md text-sm font-semibold hover:bg-gray-400 transition"
                            >
                                キャンセル
                            </Link>
                            <button
                                type="submit"
                                disabled={processing}
                                className="bg-indigo-600 text-white px-6 py-2 rounded-md text-sm font-semibold hover:bg-indigo-700 transition disabled:opacity-50"
                            >
                                更新する
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}