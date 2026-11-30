<?php

use App\Http\Controllers\VisitorApplicationController;
use App\Http\Controllers\Admin\UserController;
use App\Http\Controllers\Admin\SecurityAreaController;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\Request;
use App\Models\User;
use Inertia\Inertia;

/*
|--------------------------------------------------------------------------
| Web Routes
|--------------------------------------------------------------------------
|
| Here is where you can register web routes for your application. These
| routes are loaded by the RouteServiceProvider within a group which
| contains the "web" middleware group. Now create something great!
|
*/

// トップページ（ウェルカム画面）
Route::get('/', function () {
    return Inertia::render('Welcome', [
        'canLogin' => Route::has('login'),
        'canRegister' => Route::has('register'),
    ]);
});

// --- ポータルサイトからのSSO自動ログイン用エンドポイント ---
Route::get('/sso-login', function (Request $request) {
    $email = $request->query('email');
    $expires = $request->query('expires');
    $signature = $request->query('signature');

    // 1. 有効期限のチェック
    if (!$expires || now()->timestamp > (int)$expires) {
        abort(403, 'SSO URL has expired.');
    }

    // 2. 署名の検証
    $appKey = env('PARENT_APP_KEY', config('app.key'));
    $expectedSignature = hash_hmac('sha256', $email . $expires, $appKey);

    if (!hash_equals($expectedSignature, (string)$signature)) {
        abort(403, 'Invalid signature.');
    }

    // 3. 親サイト（portalsight）から対象ユーザー情報を取得して反映
    $pUser = DB::connection('portalsight')
        ->table('users as u')
        ->leftJoin('user_details as ud', 'u.id', '=', 'ud.user_id')
        ->where('u.email', $email)
        ->select([
            'u.name',
            'u.email',
            'u.password',
            'u.employee_number',
            'u.role as user_role',
            'u.is_admin',
            'ud.employee_code as detail_employee_code',
            'ud.name_kanji',
            'ud.role as detail_role',
        ])
        ->first();

    $employeeCode = $pUser->detail_employee_code ?? $pUser->employee_number ?? null;
    if (empty($employeeCode)) {
        $employeeCode = 'SSO_' . strtoupper(substr(md5((string)$email), 0, 8));
    }

    $allowedRoles = ['user', 'sys_approver', 'sys_manager'];
    $rawRole = $pUser->detail_role ?? $pUser->user_role ?? 'user';
    $role = in_array($rawRole, $allowedRoles, true) ? $rawRole : 'user';

    $userData = [
        'employee_code' => $employeeCode,
        'name' => $pUser->name_kanji ?? $pUser->name ?? explode('@', (string)$email)[0],
        'email' => $pUser->email ?? $email,
        'password' => $pUser->password ?? bcrypt(str()->random(16)),
        'role' => $role,
        'is_admin' => (int)($pUser->is_admin ?? 0),
    ];

    $user = User::where('email', $email)
        ->orWhere('employee_code', $employeeCode)
        ->first();

    if ($user) {
        $user->update($userData);
        $user->refresh();
    } else {
        $user = User::create($userData);
    }

    Auth::login($user);
    $request->session()->regenerate();

    return redirect()->route('dashboard')
        ->header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
        ->header('Pragma', 'no-cache');
})->name('sso.login');

// ログイン直後の /dashboard アクセスを訪問者申請一覧へ転送
Route::middleware(['auth', 'verified'])->get('/dashboard', function () {
    return redirect()->route('visitor-applications.index');
})->name('dashboard');

// 認証済みユーザー向けの訪問者管理システムルート
Route::middleware(['auth', 'verified'])->group(function () {
    // 申請一覧（進行中メイン画面）
    Route::get('/visitor-applications', [VisitorApplicationController::class, 'index'])->name('visitor-applications.index');
    // 対応履歴一覧（完了分・直近3ヶ月）
    Route::get('/visitor-applications/history', [VisitorApplicationController::class, 'history'])->name('visitor-applications.history');
    // 新規申請画面
    Route::get('/visitor-applications/create', [VisitorApplicationController::class, 'create'])->name('visitor-applications.create');
    // 申請保存処理
    Route::post('/visitor-applications', [VisitorApplicationController::class, 'store'])->name('visitor-applications.store');

    // 申請の編集・更新・削除ルート
    Route::get('/visitor-applications/{application}/edit', [VisitorApplicationController::class, 'edit'])->name('visitor-applications.edit');
    Route::put('/visitor-applications/{application}', [VisitorApplicationController::class, 'update'])->name('visitor-applications.update');
    
    // 一覧画面からの進捗（対応日時・対応者）ダイレクト更新ルート
    Route::put('/visitor-applications/{application}/progress', [VisitorApplicationController::class, 'updateProgress'])->name('visitor-applications.update-progress');

    Route::delete('/visitor-applications/{application}', [VisitorApplicationController::class, 'destroy'])->name('visitor-applications.destroy');

    // 承認タスク一覧
    Route::get('/visitor-applications/approvals', [VisitorApplicationController::class, 'approvals'])->name('visitor-applications.approvals');
    // 承認・却下実行
    Route::post('/visitor-applications/{application}/approval', [VisitorApplicationController::class, 'processApproval'])->name('visitor-applications.process-approval');

    //メニュー画面（is_admin = 1 のユーザーのみアクセス可能）
    Route::get('/admin/menu', function () {
        $user = Auth::user();

        if (!$user || $user->is_admin != 1) {
            abort(403, 'アクセス権限がありません。');
        }
        return Inertia::render('Admin/Index');
    })->name('admin.index');

    // ユーザー管理関連のルート（is_admin = 1 のユーザーのみアクセス可能）
    Route::get('/admin/users', [UserController::class, 'index'])->name('admin.users.index');
    Route::get('/admin/users/create', [UserController::class, 'create'])->name('admin.users.create');
    Route::post('/admin/users', [UserController::class, 'store'])->name('admin.users.store');
    Route::get('/admin/users/{user}/edit', [UserController::class, 'edit'])->name('admin.users.edit');
    Route::put('/admin/users/{user}', [UserController::class, 'update'])->name('admin.users.update');
    Route::delete('/admin/users/{user}', [UserController::class, 'destroy'])->name('admin.users.destroy');

    // エリア管理関連のルート（is_admin = 1 のユーザーのみアクセス可能）
    Route::get('/admin/areas', [SecurityAreaController::class, 'index'])->name('admin.areas.index');
    Route::get('/admin/areas/export', [SecurityAreaController::class, 'export'])->name('admin.areas.export');
    Route::post('/admin/areas/import', [SecurityAreaController::class, 'import'])->name('admin.areas.import');
    Route::get('/admin/areas/create', [SecurityAreaController::class, 'create'])->name('admin.areas.create');
    Route::post('/admin/areas', [SecurityAreaController::class, 'store'])->name('admin.areas.store');
    Route::get('/admin/areas/{area}/edit', [SecurityAreaController::class, 'edit'])->name('admin.areas.edit');
    Route::put('/admin/areas/{area}', [SecurityAreaController::class, 'update'])->name('admin.areas.update');
    Route::delete('/admin/areas/{area}', [SecurityAreaController::class, 'destroy'])->name('admin.areas.destroy');
});

// Breeze認証ルーティングの読み込み
require __DIR__.'/auth.php';

// ログアウト後の遷移先を http://18.182.179.224/ に変更
Route::post('/logout', function (Request $request) {
    Auth::guard('web')->logout();

    $request->session()->invalidate();
    $request->session()->regenerateToken();

    return Inertia::location('http://18.182.179.224/');
})->middleware('auth')->name('logout');