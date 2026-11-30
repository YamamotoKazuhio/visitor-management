import React from 'react';
import { Head, Link } from '@inertiajs/react';

export default function Welcome({ auth, canLogin }) {
    return (
        <>
            <Head title="トップページ" />
            <div className="min-h-screen bg-gray-100 flex flex-col justify-center items-center">
                <div className="max-w-md w-full bg-white p-8 rounded-lg shadow-md text-center space-y-6">
                    {/* タイトル表示 */}
                    <h1 className="text-2xl font-bold text-gray-800">
                        入館管理システム
                    </h1>
                    <p className="text-sm text-gray-600">
                        安全な来訪履歴およびセキュリティエリア入室管理を行います。
                    </p>

                    {/* ログインボタン */}
                    {canLogin && (
                        <div className="pt-4">
                            {auth && auth.user ? (
                                <Link
                                    href={route('visitor-applications.index')}
                                    className="block w-full bg-blue-600 text-white py-2 px-4 rounded-md font-semibold hover:bg-blue-700 transition"
                                >
                                    ダッシュボードへ移動
                                </Link>
                            ) : (
                                <Link
                                    href={route('login')}
                                    className="block w-full bg-blue-600 text-white py-2 px-4 rounded-md font-semibold hover:bg-blue-700 transition"
                                >
                                    ログイン
                                </Link>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </>
    );
}