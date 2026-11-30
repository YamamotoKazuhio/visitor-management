import React from 'react';
import { useForm } from '@inertiajs/react';

export default function AuthenticatedLayout({ user, header, children }) {
    const { post } = useForm();

    const handleLogout = (e) => {
        e.preventDefault();
        post(route('logout'));
    };

    return (
        <div className="min-h-screen bg-gray-100">
            {/* ヘッダー領域 */}
            {header && (
                <header className="bg-white shadow">
                    <div className="max-w-7xl mx-auto py-4 px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                        <div className="w-full sm:w-auto">
                            {header}
                        </div>
                        {/* ログインユーザー名とログオフボタン */}
                        <div className="flex items-center space-x-4 self-end sm:self-auto">
                            <span className="text-sm font-medium text-gray-700">
                                ログイン中: {user?.name} さん
                            </span>
                            <button
                                onClick={handleLogout}
                                className="bg-red-600 text-white px-4 py-2 rounded-md text-sm font-semibold hover:bg-red-700 transition shadow-sm"
                            >
                                ログオフ
                            </button>
                        </div>
                    </div>
                </header>
            )}

            {/* メインコンテンツ */}
            <main>{children}</main>
        </div>
    );
}