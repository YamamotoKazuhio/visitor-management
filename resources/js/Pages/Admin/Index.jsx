import React from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link } from '@inertiajs/react';

export default function AdminIndex({ auth }) {
    return (
        <AuthenticatedLayout
    user={auth.user}
    header={
        <div className="flex justify-between items-center w-full">
            <h2 className="font-semibold text-xl text-gray-800 leading-tight">管理者メニュー</h2>
            <Link
                href={route('visitor-applications.index')}
                className="bg-gray-600 text-white px-4 py-2 rounded-md text-sm font-semibold hover:bg-gray-700 transition ml-4"
            >
                入館申請一覧に戻る
            </Link>
        </div>
    }
>
            <Head title="管理者メニュー" />

            <div className="py-12 max-w-7xl mx-auto sm:px-6 lg:px-8 space-y-6">
                <div className="bg-white overflow-hidden shadow-sm sm:rounded-lg p-6">
                    <h3 className="text-lg font-bold text-gray-800 mb-4">システム管理機能</h3>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* ユーザー管理セクション */}
                        <div className="border p-6 rounded-lg shadow-sm bg-gray-50 flex flex-col justify-between">
                            <div>
                                <h4 className="font-bold text-md text-gray-700 mb-2">ユーザー管理</h4>
                                <p className="text-sm text-gray-600 mb-4">
                                    システムのユーザー情報の新規登録、編集、削除を行います。
                                </p>
                            </div>
                            <div>
                                <Link
                                    href={route('admin.users.index')}
                                    className="inline-block bg-blue-600 text-white px-4 py-2 rounded text-sm font-semibold hover:bg-blue-700 transition"
                                >
                                    ユーザー一覧・管理へ
                                </Link>
                            </div>
                        </div>

                        {/* エリア管理セクション */}
                        <div className="border p-6 rounded-lg shadow-sm bg-gray-50 flex flex-col justify-between">
                            <div>
                                <h4 className="font-bold text-md text-gray-700 mb-2">エリア管理</h4>
                                <p className="text-sm text-gray-600 mb-4">
                                    セキュリティエリアの新規登録、編集、削除を行います。
                                </p>
                            </div>
                            <div>
                                <Link
                                    href={route('admin.areas.index')}
                                    className="inline-block bg-indigo-600 text-white px-4 py-2 rounded text-sm font-semibold hover:bg-indigo-700 transition"
                                >
                                    エリア一覧・管理へ
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}