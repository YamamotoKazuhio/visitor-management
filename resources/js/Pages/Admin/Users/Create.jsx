import React from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, useForm } from '@inertiajs/react';

export default function UserCreate({ auth, departments }) {
    const { data, setData, post, processing, errors } = useForm({
        employee_code: '',
        name: '',
        email: '',
        password: '',
        department_id: departments.length > 0 ? departments[0].id : '',
        role: 'user',
        is_admin: 0,
    });

    const submit = (e) => {
        e.preventDefault();
        post(route('admin.users.store'));
    };

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={
                <div className="flex justify-between items-center">
                    <h2 className="font-semibold text-xl text-gray-800 leading-tight">新規ユーザー登録</h2>
                </div>
            }
        >
            <Head title="新規ユーザー登録" />

            <div className="py-12 max-w-4xl mx-auto sm:px-6 lg:px-8">
                <Link
                    href={route('admin.users.index')}
                    className="bg-gray-600 text-white px-4 py-2 rounded-md text-sm font-semibold hover:bg-gray-700 transition"
                >
                    ユーザー一覧に戻る
                </Link>
                <div className="bg-white overflow-hidden shadow-sm sm:rounded-lg p-6">
                    <form onSubmit={submit} className="space-y-6">
                        {/* 社員番号 */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700">社員番号</label>
                            <input
                                type="text"
                                value={data.employee_code}
                                onChange={(e) => setData('employee_code', e.target.value)}
                                className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                                placeholder="例: EMP001"
                            />
                            {errors.employee_code && <div className="text-red-600 text-sm mt-1">{errors.employee_code}</div>}
                        </div>

                        {/* 氏名 */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700">氏名</label>
                            <input
                                type="text"
                                value={data.name}
                                onChange={(e) => setData('name', e.target.value)}
                                className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                                placeholder="例: 山田 太郎"
                            />
                            {errors.name && <div className="text-red-600 text-sm mt-1">{errors.name}</div>}
                        </div>

                        {/* メールアドレス */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700">メールアドレス</label>
                            <input
                                type="email"
                                value={data.email}
                                onChange={(e) => setData('email', e.target.value)}
                                className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                                placeholder="例: yamada@example.com"
                            />
                            {errors.email && <div className="text-red-600 text-sm mt-1">{errors.email}</div>}
                        </div>

                        {/* パスワード */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700">初期パスワード</label>
                            <input
                                type="password"
                                value={data.password}
                                onChange={(e) => setData('password', e.target.value)}
                                className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                                placeholder="6文字以上"
                            />
                            {errors.password && <div className="text-red-600 text-sm mt-1">{errors.password}</div>}
                        </div>

                        {/* 所属部署 */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700">所属部署</label>
                            <select
                                value={data.department_id}
                                onChange={(e) => setData('department_id', e.target.value)}
                                className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                            >
                                <option value="">未所属</option>
                                {departments.map((dep) => (
                                    <option key={dep.id} value={dep.id}>
                                        {dep.name}
                                    </option>
                                ))}
                            </select>
                            {errors.department_id && <div className="text-red-600 text-sm mt-1">{errors.department_id}</div>}
                        </div>

                        {/* ロール */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700">ロール（権限）</label>
                            <select
                                value={data.role}
                                onChange={(e) => setData('role', e.target.value)}
                                className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                            >
                                <option value="user">一般ユーザー (user)</option>
                                <option value="sys_approver">システム承認者 (sys_approver)</option>
                                <option value="sys_manager">システム管理者 (sys_manager)</option>
                            </select>
                            {errors.role && <div className="text-red-600 text-sm mt-1">{errors.role}</div>}
                        </div>

                        {/* 管理者フラグ (is_admin) */}
                        <div className="flex items-center space-x-3">
                            <input
                                type="checkbox"
                                id="is_admin"
                                checked={data.is_admin === 1}
                                onChange={(e) => setData('is_admin', e.target.checked ? 1 : 0)}
                                className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
                            />
                            <label htmlFor="is_admin" className="text-sm font-medium text-gray-700">
                                管理者画面へのアクセス権限を付与する (is_admin = 1)
                            </label>
                        </div>

                        {/* ボタン類 */}
                        <div className="flex justify-end space-x-3 pt-4 border-t">
                            <Link
                                href={route('admin.users.index')}
                                className="bg-gray-300 text-gray-700 px-4 py-2 rounded-md text-sm font-semibold hover:bg-gray-400 transition"
                            >
                                キャンセル
                            </Link>
                            <button
                                type="submit"
                                disabled={processing}
                                className="bg-blue-600 text-white px-6 py-2 rounded-md text-sm font-semibold hover:bg-blue-700 transition disabled:opacity-50"
                            >
                                登録する
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}