import React, { useState, useMemo, useEffect } from "react";
import AuthenticatedLayout from "@/Layouts/AuthenticatedLayout";
import { Head, Link, useForm } from "@inertiajs/react";

const PAGE_SIZE = 10;

export default function UserIndex({ auth, users = [] }) {
    const { delete: destroy } = useForm();

    const [searchEmployeeCode, setSearchEmployeeCode] = useState("");
    const [searchName, setSearchName] = useState("");
    const [searchEmail, setSearchEmail] = useState("");
    const [searchDepartment, setSearchDepartment] = useState("");
    const [searchAdmin, setSearchAdmin] = useState(""); // "" | "1" | "0"
    const [searchRole, setSearchRole] = useState("");
    const [currentPage, setCurrentPage] = useState(1);

    const handleDelete = (id, name) => {
        if (confirm(`本当に「${name}」を削除しますか？`)) {
            destroy(route("admin.users.destroy", id));
        }
    };

    const getDepartmentLabel = (department) => {
        if (!department) {
            return "未所属";
        }
        if (typeof department === "object") {
            return department.name || "未所属";
        }
        return String(department).trim() || "未所属";
    };

    // 所属部署プルダウンの選択肢（usersから重複なしで抽出）
    const departmentOptions = useMemo(() => {
        const set = new Set();
        (users || []).forEach((u) => {
            const label = getDepartmentLabel(u.department);
            if (label) {
                set.add(label);
            }
        });
        return Array.from(set).sort((a, b) => a.localeCompare(b, "ja"));
    }, [users]);

    // ロールプルダウンの選択肢（usersから重複なしで抽出）
    const roleOptions = useMemo(() => {
        const set = new Set();
        (users || []).forEach((u) => {
            if (u.role) {
                set.add(String(u.role));
            }
        });
        return Array.from(set);
    }, [users]);

    // 検索条件によるフィルタリング
    const filteredUsers = useMemo(() => {
        const codeQuery = searchEmployeeCode.trim().toLowerCase();
        const nameQuery = searchName.trim().toLowerCase();
        const emailQuery = searchEmail.trim().toLowerCase();

        return (users || []).filter((u) => {
            if (codeQuery) {
                const empCode = String(u.employee_code ?? "").toLowerCase();
                if (!empCode.includes(codeQuery)) return false;
            }

            if (nameQuery) {
                const userName = String(u.name ?? "").toLowerCase();
                if (!userName.includes(nameQuery)) return false;
            }

            if (emailQuery) {
                const userEmail = String(u.email ?? "").toLowerCase();
                if (!userEmail.includes(emailQuery)) return false;
            }

            if (searchDepartment) {
                const deptLabel = getDepartmentLabel(u.department);
                if (deptLabel !== searchDepartment) return false;
            }

            if (searchAdmin !== "") {
                const isAdminFlag = Number(u.is_admin) === 1 ? "1" : "0";
                if (isAdminFlag !== searchAdmin) return false;
            }

            if (searchRole) {
                if (String(u.role ?? "") !== searchRole) return false;
            }

            return true;
        });
    }, [
        users,
        searchEmployeeCode,
        searchName,
        searchEmail,
        searchDepartment,
        searchAdmin,
        searchRole,
    ]);

    // 検索条件が変わったら1ページ目に戻す
    useEffect(() => {
        setCurrentPage(1);
    }, [
        searchEmployeeCode,
        searchName,
        searchEmail,
        searchDepartment,
        searchAdmin,
        searchRole,
    ]);

    const totalPages = Math.max(1, Math.ceil(filteredUsers.length / PAGE_SIZE));
    const safeCurrentPage = Math.min(currentPage, totalPages);

    const paginatedUsers = useMemo(() => {
        const startIndex = (safeCurrentPage - 1) * PAGE_SIZE;
        return filteredUsers.slice(startIndex, startIndex + PAGE_SIZE);
    }, [filteredUsers, safeCurrentPage]);

    const handleResetFilters = () => {
        setSearchEmployeeCode("");
        setSearchName("");
        setSearchEmail("");
        setSearchDepartment("");
        setSearchAdmin("");
        setSearchRole("");
        setCurrentPage(1);
    };

    const startItemNumber =
        filteredUsers.length === 0 ? 0 : (safeCurrentPage - 1) * PAGE_SIZE + 1;
    const endItemNumber = Math.min(
        safeCurrentPage * PAGE_SIZE,
        filteredUsers.length
    );

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={
                <div className="flex justify-between items-center w-full">
                    <h2 className="font-semibold text-xl text-gray-800 leading-tight">
                        ユーザー管理
                    </h2>
                    <div className="space-x-2"></div>
                </div>
            }
        >
            <Head title="ユーザー管理" />

            <div className="py-12 max-w-7xl mx-auto sm:px-6 lg:px-8 w-full space-y-6">
                <div className="flex justify-end space-x-2 w-full">
                    <Link
                        href={route("admin.users.create")}
                        className="bg-blue-600 text-white px-4 py-2 rounded-md text-sm font-semibold hover:bg-blue-700 transition"
                    >
                        新規ユーザー登録
                    </Link>
                    <Link
                        href={route("admin.index")}
                        className="bg-gray-600 text-white px-4 py-2 rounded-md text-sm font-semibold hover:bg-gray-700 transition"
                    >
                        管理者メニューに戻る
                    </Link>
                </div>

                {/* 検索フォーム */}
                <div className="bg-white overflow-hidden shadow-sm sm:rounded-lg p-6">
                    <div className="flex justify-between items-center mb-4">
                        <h3 className="text-base font-bold text-gray-700">
                            検索条件
                        </h3>
                        <button
                            type="button"
                            onClick={handleResetFilters}
                            className="text-sm text-gray-600 hover:text-gray-900 underline"
                        >
                            条件をリセット
                        </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                社員番号
                            </label>
                            <input
                                type="text"
                                value={searchEmployeeCode}
                                onChange={(e) => setSearchEmployeeCode(e.target.value)}
                                placeholder="社員番号で検索"
                                className="w-full border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500 text-sm"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                氏名
                            </label>
                            <input
                                type="text"
                                value={searchName}
                                onChange={(e) => setSearchName(e.target.value)}
                                placeholder="氏名で検索"
                                className="w-full border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500 text-sm"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                メールアドレス
                            </label>
                            <input
                                type="text"
                                value={searchEmail}
                                onChange={(e) => setSearchEmail(e.target.value)}
                                placeholder="メールアドレスで検索"
                                className="w-full border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500 text-sm"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                所属部署
                            </label>
                            <select
                                value={searchDepartment}
                                onChange={(e) => setSearchDepartment(e.target.value)}
                                className="w-full border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500 text-sm"
                            >
                                <option value="">すべて</option>
                                {departmentOptions.map((dept) => (
                                    <option key={dept} value={dept}>
                                        {dept}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                権限
                            </label>
                            <select
                                value={searchAdmin}
                                onChange={(e) => setSearchAdmin(e.target.value)}
                                className="w-full border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500 text-sm"
                            >
                                <option value="">すべて</option>
                                <option value="1">管理者</option>
                                <option value="0">一般（管理者以外）</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                ロール
                            </label>
                            <select
                                value={searchRole}
                                onChange={(e) => setSearchRole(e.target.value)}
                                className="w-full border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500 text-sm"
                            >
                                <option value="">すべて</option>
                                {roleOptions.map((role) => (
                                    <option key={role} value={role}>
                                        {role}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>
                </div>

                {/* ユーザー一覧（1ページ最大10件） */}
                <div className="bg-white overflow-hidden shadow-sm sm:rounded-lg p-6">
                    <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2 mb-4">
                        <h3 className="text-lg font-bold text-gray-700">
                            登録ユーザー一覧
                        </h3>
                        <div className="text-sm text-gray-600">
                            {filteredUsers.length}件中 {startItemNumber}〜{endItemNumber}件を表示
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-gray-200">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                                        社員番号
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                                        氏名
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                                        メールアドレス
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                                        所属部署
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                                        権限 / ロール
                                    </th>
                                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                                        操作
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-200">
                                {paginatedUsers.length === 0 ? (
                                    <tr>
                                        <td
                                            colSpan="6"
                                            className="px-6 py-8 text-center text-sm text-gray-500"
                                        >
                                            該当するユーザーが見つかりません。
                                        </td>
                                    </tr>
                                ) : (
                                    paginatedUsers.map((u) => (
                                        <tr key={u.id}>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                                                {u.employee_code}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                                {u.name}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                                {u.email}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                                {getDepartmentLabel(u.department)}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                                {Number(u.is_admin) === 1 ? (
                                                    <span className="bg-purple-100 text-purple-800 px-2 py-0.5 rounded text-xs font-bold mr-1">
                                                        管理者
                                                    </span>
                                                ) : null}
                                                <span className="bg-gray-100 text-gray-800 px-2 py-0.5 rounded text-xs">
                                                    {u.role}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium space-x-2">
                                                <Link
                                                    href={route(
                                                        "admin.users.edit",
                                                        u.id,
                                                    )}
                                                    className="text-indigo-600 hover:text-indigo-900"
                                                >
                                                    編集
                                                </Link>
                                                <button
                                                    onClick={() =>
                                                        handleDelete(u.id, u.name)
                                                    }
                                                    className="text-red-600 hover:text-red-900"
                                                >
                                                    削除
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* ページネーション（1ページ10件） */}
                    {filteredUsers.length > 0 && (
                        <div className="flex flex-col sm:flex-row justify-between items-center gap-3 mt-4 pt-4 border-t border-gray-200">
                            <div className="text-xs text-gray-500">
                                1ページあたり {PAGE_SIZE} 件表示（{safeCurrentPage} / {totalPages} ページ）
                            </div>
                            <div className="flex items-center space-x-2">
                                <button
                                    type="button"
                                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                                    disabled={safeCurrentPage <= 1}
                                    className="px-3 py-1.5 text-sm rounded border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                    前へ
                                </button>

                                {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                                    <button
                                        key={page}
                                        type="button"
                                        onClick={() => setCurrentPage(page)}
                                        className={`px-3 py-1.5 text-sm rounded border ${
                                            page === safeCurrentPage
                                                ? "border-indigo-600 bg-indigo-600 text-white font-semibold"
                                                : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                                        }`}
                                    >
                                        {page}
                                    </button>
                                ))}

                                <button
                                    type="button"
                                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                                    disabled={safeCurrentPage >= totalPages}
                                    className="px-3 py-1.5 text-sm rounded border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                    次へ
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </AuthenticatedLayout>
    );
}