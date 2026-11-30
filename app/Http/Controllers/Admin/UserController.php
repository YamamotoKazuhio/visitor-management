<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\Department;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Inertia\Inertia;

class UserController extends Controller
{
    // ユーザー一覧画面（親サイト PortalSight から取得）
    public function index()
    {
        $users = DB::connection('portalsight')
            ->table('users as u')
            ->leftJoin('user_details as ud', 'u.id', '=', 'ud.user_id')
            ->select([
                'u.id',
                DB::raw('COALESCE(ud.employee_code, u.employee_number) as employee_code'),
                DB::raw('COALESCE(ud.name_kanji, u.name) as name'),
                'u.email',
                DB::raw('COALESCE(ud.department, u.department) as department'),
                'u.is_admin',
                DB::raw('COALESCE(ud.role, u.role) as role'),
            ])
            ->orderBy('u.id')
            ->get();

        return Inertia::render('Admin/Users/Index', [
            'users' => $users
        ]);
    }

    // 新規登録画面
    public function create()
    {
        $departments = Department::all();
        return Inertia::render('Admin/Users/Create', [
            'departments' => $departments
        ]);
    }

    // 登録処理
    public function store(Request $request)
    {
        $request->validate([
            'employee_code' => 'required|string|unique:users,employee_code',
            'name' => 'required|string|max:255',
            'email' => 'required|email|unique:users,email',
            'password' => 'required|string|min:6',
            'department_id' => 'nullable|exists:departments,id',
            'role' => 'required|in:user,sys_approver,sys_manager',
            'is_admin' => 'boolean',
        ]);

        User::create([
            'employee_code' => $request->employee_code,
            'name' => $request->name,
            'email' => $request->email,
            'password' => Hash::make($request->password),
            'department_id' => $request->department_id,
            'role' => $request->role,
            'is_admin' => $request->is_admin ?? 0,
        ]);

        return redirect()->route('admin.users.index')->with('success', 'ユーザーを登録しました。');
    }

    // 編集画面
    public function edit(User $user)
    {
        $departments = Department::all();
        return Inertia::render('Admin/Users/Edit', [
            'userItem' => $user,
            'departments' => $departments
        ]);
    }

    // 更新処理
    public function update(Request $request, User $user)
    {
        $request->validate([
            'employee_code' => 'required|string|unique:users,employee_code,' . $user->id,
            'name' => 'required|string|max:255',
            'email' => 'required|email|unique:users,email,' . $user->id,
            'department_id' => 'nullable|exists:departments,id',
            'role' => 'required|in:user,sys_approver,sys_manager',
            'is_admin' => 'boolean',
            'password' => 'nullable|string|min:6',
        ]);

        $data = [
            'employee_code' => $request->employee_code,
            'name' => $request->name,
            'email' => $request->email,
            'department_id' => $request->department_id,
            'role' => $request->role,
            'is_admin' => $request->is_admin ?? 0,
        ];

        if ($request->filled('password')) {
            $data['password'] = Hash::make($request->password);
        }

        $user->update($data);

        return redirect()->route('admin.users.index')->with('success', 'ユーザー情報を更新しました。');
    }

    // 削除処理
    public function destroy(User $user)
    {
        /** @var User $currentUser */
        $currentUser = Auth::user();

        // 自分自身の削除を防ぐなどの安全策
        if ($currentUser && $currentUser->id === $user->id) {
            return back()->withErrors(['error' => '自分自身を削除することはできません。']);
        }

        $user->delete();
        return redirect()->route('admin.users.index')->with('success', 'ユーザーを削除しました。');
    }
}