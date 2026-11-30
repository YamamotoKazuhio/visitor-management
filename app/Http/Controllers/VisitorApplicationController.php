<?php

namespace App\Http\Controllers;

use App\Models\MeetingRoom;
use App\Models\SecurityArea;
use App\Models\User;
use App\Models\VisitorApplication;
use App\Services\ApprovalService;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;

class VisitorApplicationController extends Controller
{
    protected $approvalService;

    public function __construct(ApprovalService $approvalService)
    {
        $this->approvalService = $approvalService;
    }

    protected function canAccessOrModify(User $user, VisitorApplication $application): bool
    {
        if ((int) ($user->is_admin ?? 0) === 1) {
            return true;
        }

        $userDeptId = $user->department_id;
        $isApplicantInDept = $application->applicant && $application->applicant->department_id === $userDeptId;
        $isHostInDept = $application->host && $application->host->department_id === $userDeptId;

        return ($application->applicant_id === $user->id) ||
               ($application->host_id === $user->id) ||
               $isApplicantInDept ||
               $isHostInDept;
    }

    /**
     * 5週間マトリクス詳細モーダル内での編集・削除可否を判定する
     * - is_admin=1: すべて可
     * - is_admin=0 かつ class_B / class_K: 自身と同じ部署の予約であれば可
     * - is_admin=0 かつ class_NA: 自身が予約したものに限り可
     */
    protected function canEditOrDeleteApplication(User $user, VisitorApplication $application, ?string $userDeptName): bool
    {
        if ((int) ($user->is_admin ?? 0) === 1) {
            return true;
        }

        $normalizedRole = strtolower(trim((string) ($user->role ?? '')));

        if (in_array($normalizedRole, ['class_b', 'class_k'], true)) {
            $appDept = trim((string) (
                $application->applicant?->department_name
                ?? $application->applicant?->department
                ?? $application->host?->department_name
                ?? $application->host?->department
                ?? ''
            ));
            $currentDept = trim((string) ($userDeptName ?? ''));

            if ($currentDept !== '' && $appDept !== '' && $currentDept === $appDept) {
                return true;
            }
            if ($user->department_id !== null && (
                (int) ($application->applicant?->department_id ?? -1) === (int) $user->department_id ||
                (int) ($application->host?->department_id ?? -1) === (int) $user->department_id
            )) {
                return true;
            }

            return false;
        }

        if ($normalizedRole === 'class_na') {
            return (int) $application->applicant_id === (int) $user->id
                || (int) $application->host_id === (int) $user->id;
        }

        return (int) $application->applicant_id === (int) $user->id
            || (int) $application->host_id === (int) $user->id;
    }

    /**
     * 親サイト側の role を子サイト（visitor_management）の users.role 許容値へ変換する
     */
    protected function normalizeChildRole(?string $rawRole): string
    {
        $allowedRoles = ['user', 'sys_approver', 'sys_manager'];
        if ($rawRole !== null && in_array($rawRole, $allowedRoles, true)) {
            return $rawRole;
        }

        return match (strtolower((string) $rawRole)) {
            'class_b', 'class_k', 'approver', 'sys_approver' => 'sys_approver',
            'manager', 'sys_manager', 'admin' => 'sys_manager',
            default => 'user',
        };
    }

    /**
     * ログインユーザーが履歴の部署単位閲覧対象（class_B / class_K / class_NA）か判定する
     */
    protected function isHistoryDepartmentViewer(User $user): bool
    {
        $targetRoles = ['class_b', 'class_k', 'class_na'];

        $localRole = strtolower(trim((string) ($user->role ?? '')));
        if (in_array($localRole, $targetRoles, true)) {
            return true;
        }

        $portalRecord = DB::connection('portalsight')
            ->table('users as u')
            ->leftJoin('user_details as ud', 'u.id', '=', 'ud.user_id')
            ->where(function ($q) use ($user) {
                $q->where('u.email', $user->email);
                if (!empty($user->employee_code)) {
                    $q->orWhere('ud.employee_code', $user->employee_code)
                      ->orWhere('u.employee_number', $user->employee_code);
                }
            })
            ->select([
                'ud.role as detail_role',
                'u.role as user_role',
            ])
            ->first();

        $portalRole = strtolower(trim((string) ($portalRecord->detail_role ?? $portalRecord->user_role ?? '')));

        return in_array($portalRole, $targetRoles, true);
    }

    /**
     * 親サイト（portalsight）から email または employee_code で部署名を取得する
     */
    protected function resolvePortalDepartmentName(User $user): ?string
    {
        $portalRecord = DB::connection('portalsight')
            ->table('users as u')
            ->leftJoin('user_details as ud', 'u.id', '=', 'ud.user_id')
            ->where(function ($q) use ($user) {
                $q->where('u.email', $user->email);
                if (!empty($user->employee_code)) {
                    $q->orWhere('ud.employee_code', $user->employee_code)
                      ->orWhere('u.employee_number', $user->employee_code);
                }
            })
            ->select([
                'ud.department as detail_department',
                'u.department as user_department',
            ])
            ->first();

        $deptName = $portalRecord->detail_department
            ?? $portalRecord->user_department
            ?? null;

        return $deptName !== null ? trim((string) $deptName) : null;
    }

    /**
     * ログインユーザーの部署名を取得（子サイト側 → 親サイト側の順で確認）
     */
    protected function getResolvedUserDepartment(User $user): ?string
    {
        if (Schema::hasColumn('users', 'department') && !empty($user->department)) {
            return trim((string) $user->department);
        }

        if (is_string($user->department ?? null) && trim($user->department) !== '') {
            return trim($user->department);
        }

        if (is_object($user->department ?? null) && !empty($user->department->name)) {
            return trim((string) $user->department->name);
        }

        $portalDept = $this->resolvePortalDepartmentName($user);
        if (!empty($portalDept)) {
            if (Schema::hasColumn('users', 'department')) {
                $user->forceFill(['department' => $portalDept])->save();
            }
            return $portalDept;
        }

        return null;
    }

    /**
     * 親サイト（portalsight）から email / employee_code をキーとした部署名マップを取得する
     */
    protected function getPortalDepartmentMaps(): array
    {
        $portalRows = DB::connection('portalsight')
            ->table('users as u')
            ->leftJoin('user_details as ud', 'u.id', '=', 'ud.user_id')
            ->select([
                'u.email',
                'u.employee_number',
                'u.department as user_department',
                'ud.employee_code as detail_employee_code',
                'ud.department as detail_department',
            ])
            ->get();

        $byEmail = [];
        $byCode = [];

        foreach ($portalRows as $row) {
            $dept = $row->detail_department ?? $row->user_department ?? null;
            $dept = $dept !== null && trim((string) $dept) !== '' ? trim((string) $dept) : null;
            if ($dept === null) {
                continue;
            }

            if (!empty($row->email)) {
                $byEmail[strtolower(trim((string) $row->email))] = $dept;
            }
            if (!empty($row->detail_employee_code)) {
                $byCode[trim((string) $row->detail_employee_code)] = $dept;
            }
            if (!empty($row->employee_number)) {
                $byCode[trim((string) $row->employee_number)] = $dept;
            }
        }

        return [$byEmail, $byCode];
    }

    /**
     * 申請レコードの関連ユーザー（host / applicant）の部署名を解決してセットする
     */
    protected function attachResolvedDepartments(VisitorApplication $app, array $portalDeptByEmail = [], array $portalDeptByCode = []): VisitorApplication
    {
        $hasDepartmentColumn = Schema::hasColumn('users', 'department');

        $resolveForUser = function ($targetUser) use ($portalDeptByEmail, $portalDeptByCode, $hasDepartmentColumn) {
            if (!$targetUser) {
                return null;
            }

            if ($hasDepartmentColumn && !empty($targetUser->department)) {
                return trim((string) $targetUser->department);
            }

            if (is_string($targetUser->department ?? null) && trim($targetUser->department) !== '') {
                return trim($targetUser->department);
            }

            if (is_object($targetUser->department ?? null) && !empty($targetUser->department->name)) {
                return trim((string) $targetUser->department->name);
            }

            $emailKey = strtolower(trim((string) ($targetUser->email ?? '')));
            if ($emailKey !== '' && !empty($portalDeptByEmail[$emailKey])) {
                return $portalDeptByEmail[$emailKey];
            }

            $codeKey = trim((string) ($targetUser->employee_code ?? ''));
            if ($codeKey !== '' && !empty($portalDeptByCode[$codeKey])) {
                return $portalDeptByCode[$codeKey];
            }

            return null;
        };

        $applyDepartmentToUser = function ($targetUser, ?string $resolvedDept) use ($hasDepartmentColumn) {
            if (!$targetUser || $resolvedDept === null) {
                return;
            }

            $targetUser->setAttribute('department_name', $resolvedDept);

            if ($hasDepartmentColumn) {
                $targetUser->setAttribute('department', $resolvedDept);
            } else {
                if (!$targetUser->relationLoaded('department') || $targetUser->getRelation('department') === null) {
                    $targetUser->setRelation('department', (object) ['name' => $resolvedDept]);
                }
            }
        };

        $applyDepartmentToUser($app->host, $resolveForUser($app->host));
        $applyDepartmentToUser($app->applicant, $resolveForUser($app->applicant));

        return $app;
    }

    /**
     * 親サイト（portalsight）のユーザー情報を取得し、子サイト側のユーザーと同期して選択肢を返す
     */
    protected function getSyncedHostUsers()
    {
        $portalUsers = DB::connection('portalsight')
            ->table('users as u')
            ->leftJoin('user_details as ud', 'u.id', '=', 'ud.user_id')
            ->select([
                'u.id as portal_user_id',
                'u.name',
                'u.full_name',
                'u.email',
                'u.password',
                'u.employee_number',
                'u.department as user_department',
                'u.role as user_role',
                'u.is_admin',
                'ud.employee_code as detail_employee_code',
                'ud.name_kanji',
                'ud.department as detail_department',
                'ud.role as detail_role',
            ])
            ->orderBy('u.id')
            ->get();

        $hasDepartmentColumn = Schema::hasColumn('users', 'department');
        $result = collect();

        foreach ($portalUsers as $pUser) {
            if (empty($pUser->email)) {
                continue;
            }

            $employeeCode = $pUser->detail_employee_code ?? $pUser->employee_number ?? null;
            if (empty($employeeCode)) {
                $employeeCode = 'PS_' . strtoupper(substr(md5($pUser->email), 0, 8));
            }

            $displayName = $pUser->name_kanji
                ?? $pUser->full_name
                ?? $pUser->name
                ?? explode('@', $pUser->email)[0];

            $rawDept = $pUser->detail_department ?? $pUser->user_department ?? null;
            $departmentName = $rawDept !== null && trim((string) $rawDept) !== ''
                ? trim((string) $rawDept)
                : null;

            $role = $this->normalizeChildRole($pUser->detail_role ?? $pUser->user_role ?? null);

            $localUser = User::where('email', $pUser->email)
                ->orWhere('employee_code', $employeeCode)
                ->first();

            $payload = [
                'employee_code' => $employeeCode,
                'name' => $displayName,
                'email' => $pUser->email,
                'role' => $role,
                'is_admin' => (int) ($pUser->is_admin ?? 0),
            ];

            if ($hasDepartmentColumn) {
                $payload['department'] = $departmentName;
            }

            if ($localUser) {
                $localUser->update($payload);
            } else {
                $payload['password'] = $pUser->password ?? bcrypt(str()->random(16));
                $localUser = User::create($payload);
            }

            $result->push([
                'id' => $localUser->id,
                'name' => $localUser->name,
                'email' => $localUser->email,
                'employee_code' => $localUser->employee_code,
                'department_id' => $localUser->department_id,
                'department' => $departmentName ?? ($hasDepartmentColumn ? $localUser->department : null) ?? $localUser->department?->name ?? null,
            ]);
        }

        return $result->values();
    }

    /**
     * 会議室予約管理DB（Conference_room.meeting_rooms）の会議室一覧を取得する
     */
    protected function getSyncedMeetingRooms()
    {
        try {
            return MeetingRoom::orderBy('id')->get();
        } catch (\Throwable $e) {
            report($e);
            return collect();
        }
    }

    /**
     * ログインユーザーに表示・選択が許可された SecurityArea 一覧を取得する
     * - is_admin=1: 全件
     * - is_admin=0: セキュリティレベルが A、または自身の所属部署と一致するもののみ
     */
    protected function getAccessibleSecurityAreas(User $user, ?string $resolvedDept)
    {
        $query = SecurityArea::query();

        if ((int) ($user->is_admin ?? 0) !== 1) {
            $userDept = trim((string) ($resolvedDept ?? ''));

            $query->where(function ($q) use ($userDept) {
                $q->whereRaw('UPPER(TRIM(COALESCE(code, ""))) = ?', ['A'])
                  ->orWhereRaw('UPPER(TRIM(COALESCE(security_level, ""))) = ?', ['A']);

                if ($userDept !== '') {
                    $q->orWhereRaw('TRIM(COALESCE(department, "")) = ?', [$userDept]);
                }
            });
        }

        return $query->orderBy('id')->get();
    }

    /**
     * ログインユーザーに表示・選択が許可された MeetingRoom 一覧を取得する
     * - is_admin=1: 全件
     * - is_admin=0: セキュリティレベルが A、または自身の所属部署と一致するもののみ
     */
    protected function getAccessibleMeetingRooms(User $user, ?string $resolvedDept)
    {
        $rooms = $this->getSyncedMeetingRooms();

        if ((int) ($user->is_admin ?? 0) === 1) {
            return $rooms;
        }

        $userDept = trim((string) ($resolvedDept ?? ''));

        return $rooms->filter(function ($room) use ($userDept) {
            $level = strtoupper(trim((string) ($room->security_level ?? '')));
            $dept = trim((string) ($room->department ?? ''));

            if ($level === 'A') {
                return true;
            }

            return $userDept !== '' && $dept === $userDept;
        })->values();
    }

    /**
     * 5週間マトリクス用のエリア・場所一覧をログインユーザーの権限に応じて取得する
     * - is_admin=1: 全登録内容を表示
     * - is_admin=0: セキュリティレベルがAと自身が所属している部署の場所のみ
     */
    protected function buildAreaMatrixRows(User $user, ?string $resolvedDept): array
    {
        $rows = collect();

        foreach ($this->getAccessibleSecurityAreas($user, $resolvedDept) as $area) {
            $level = strtoupper(trim((string) ($area->security_level ?: $area->code ?: 'A')));
            $dept = trim((string) ($area->department ?? ''));
            $areaLabel = trim((string) ($area->area ?? ''));
            $nameLabel = trim((string) ($area->name ?? ''));

            $rows->push([
                'key' => 'area_' . $area->id,
                'security_level' => $level,
                'department' => $dept !== '' ? $dept : '—',
                'area' => $areaLabel !== '' ? $areaLabel : '—',
                'name' => $nameLabel,
            ]);
        }

        foreach ($this->getAccessibleMeetingRooms($user, $resolvedDept) as $room) {
            $level = strtoupper(trim((string) ($room->security_level ?: 'B')));
            $dept = trim((string) ($room->department ?? ''));
            $areaLabel = trim((string) ($room->area ?? ''));
            $nameLabel = trim((string) ($room->name ?? ''));

            $rows->push([
                'key' => 'room_' . $room->id,
                'security_level' => $level,
                'department' => $dept !== '' ? $dept : '—',
                'area' => $areaLabel !== '' ? $areaLabel : '—',
                'name' => $nameLabel,
            ]);
        }

        return $rows->values()->all();
    }

    /**
     * 会議室予約管理DB（Conference_room.reservations）の予約枠一覧を取得する
     */
    protected function getConferenceRoomReservations()
    {
        try {
            $roomsById = MeetingRoom::all()->keyBy('id');

            return DB::connection('conference_room')
                ->table('reservations')
                ->whereNotNull('date')
                ->whereNotNull('start_time')
                ->orderBy('date', 'asc')
                ->orderBy('start_time', 'asc')
                ->get(['id', 'meeting_room_id', 'title', 'date', 'start_time', 'end_time'])
                ->map(function ($res) use ($roomsById) {
                    $room = $roomsById->get($res->meeting_room_id);
                    $startStr = substr((string) $res->start_time, 0, 5);
                    $endStr = $res->end_time ? substr((string) $res->end_time, 0, 5) : $startStr;

                    $startCarbon = Carbon::parse($res->date . ' ' . $startStr . ':00');
                    $endCarbon = Carbon::parse($res->date . ' ' . $endStr . ':00');

                    if ($endCarbon->lt($startCarbon)) {
                        $endCarbon = $startCarbon->copy();
                    }

                    return [
                        'id' => $res->id,
                        'meeting_room_id' => $res->meeting_room_id,
                        'room_name' => $room?->name ?? '',
                        'title' => $res->title ?? '会議室予約',
                        'date' => (string) $res->date,
                        'start_time' => $startStr,
                        'end_time' => $endStr,
                        'start_at' => $startCarbon->format('Y-m-d\TH:i'),
                        'end_at' => $endCarbon->format('Y-m-d\TH:i'),
                    ];
                })
                ->filter(fn ($item) => $item['room_name'] !== '')
                ->values();
        } catch (\Throwable $e) {
            report($e);
            return collect();
        }
    }

    /**
     * 会議室予約管理（Conference_room.reservations）と日時・部屋名が重複しているか判定する
     */
    protected function findConferenceRoomConflictMessage(string $roomName, string $startAtStr, ?string $endAtStr): ?string
    {
        $newStart = Carbon::parse($startAtStr);
        $newEnd = !empty($endAtStr) ? Carbon::parse($endAtStr) : $newStart->copy();

        if ($newEnd->lt($newStart)) {
            return '来訪終了日時は来訪開始日時以降の日時を指定してください。';
        }

        $reservations = $this->getConferenceRoomReservations();

        foreach ($reservations as $res) {
            if (trim((string) $res['room_name']) !== trim($roomName)) {
                continue;
            }

            $resStart = Carbon::parse($res['start_at']);
            $resEnd = Carbon::parse($res['end_at']);

            if ($resStart->lt($newEnd) && $resEnd->gt($newStart)) {
                return sprintf(
                    '会議室予約管理にて「%s」は %s 〜 %s の時間帯に既に予約（%s）が入っています。',
                    $roomName,
                    $resStart->format('Y/m/d H:i'),
                    $resEnd->format('Y/m/d H:i'),
                    $res['title']
                );
            }
        }

        return null;
    }

    /**
     * 既存の予約枠一覧を取得する（部屋の空き状況表示・重複判定用）
     */
    protected function getBookedRoomSlots(?int $ignoreApplicationId = null)
    {
        $query = VisitorApplication::query()
            ->where('id', '!=', 3)
            ->where('status', '!=', 'rejected')
            ->whereNotNull('room_name')
            ->whereNotNull('start_at');

        if ($ignoreApplicationId !== null) {
            $query->where('id', '!=', $ignoreApplicationId);
        }

        return $query->orderBy('start_at', 'asc')
            ->get(['id', 'security_area', 'room_name', 'start_at', 'end_at', 'company_name', 'status'])
            ->map(function ($item) {
                $start = Carbon::parse($item->start_at);
                $end = $item->end_at ? Carbon::parse($item->end_at) : $start->copy();

                return [
                    'id' => $item->id,
                    'security_area' => $item->security_area,
                    'room_name' => $item->room_name,
                    'start_at' => $start->format('Y-m-d\TH:i'),
                    'end_at' => $end->format('Y-m-d\TH:i'),
                    'company_name' => $item->company_name,
                    'status' => $item->status,
                ];
            })
            ->values();
    }

    /**
     * 指定された部屋・時間帯が既存の予約と重複しているか判定し、重複していればエラーメッセージを返す
     */
    protected function findRoomConflictMessage(string $roomName, string $startAtStr, ?string $endAtStr, ?int $ignoreApplicationId = null): ?string
    {
        $newStart = Carbon::parse($startAtStr);
        $newEnd = !empty($endAtStr) ? Carbon::parse($endAtStr) : $newStart->copy();

        if ($newEnd->lt($newStart)) {
            return '来訪終了日時は来訪開始日時以降の日時を指定してください。';
        }

        $candidates = VisitorApplication::query()
            ->where('id', '!=', 3)
            ->where('status', '!=', 'rejected')
            ->where('room_name', $roomName)
            ->whereNotNull('start_at')
            ->when($ignoreApplicationId !== null, function ($q) use ($ignoreApplicationId) {
                $q->where('id', '!=', $ignoreApplicationId);
            })
            ->get(['id', 'room_name', 'start_at', 'end_at', 'company_name']);

        foreach ($candidates as $existing) {
            $existingStart = Carbon::parse($existing->start_at);
            $existingEnd = $existing->end_at ? Carbon::parse($existing->end_at) : $existingStart->copy();

            $isOverlapping = $existingStart->lt($newEnd) && $existingEnd->gt($newStart);

            if ($isOverlapping) {
                return sprintf(
                    '「%s」は %s 〜 %s の時間帯に既に予約（%s）が入っています。別の部屋または時間帯を選択してください。',
                    $roomName,
                    $existingStart->format('Y/m/d H:i'),
                    $existingEnd->format('Y/m/d H:i'),
                    $existing->company_name ?? '別申請'
                );
            }
        }

        return null;
    }

    public function index()
    {
        /** @var \App\Models\User $user */
        $user = Auth::user();
        $resolvedDept = $this->getResolvedUserDepartment($user);
        [$portalDeptByEmail, $portalDeptByCode] = $this->getPortalDepartmentMaps();

        $query = VisitorApplication::with(['applicant.department', 'host.department', 'visitors', 'approvals.approver'])
            ->where('id', '!=', 3)
            ->whereNull('actual_end_at');

        if ((int) ($user->is_admin ?? 0) !== 1) {
            $userDeptId = $user->department_id;

            if (!empty($userDeptId)) {
                $query->whereHas('applicant', function ($q) use ($userDeptId) {
                    $q->where('department_id', $userDeptId);
                });
            } else {
                $query->where('applicant_id', $user->id);
            }
        }

        $applications = $query->orderBy('start_at', 'asc')->get()->map(function ($app) use ($user, $resolvedDept, $portalDeptByEmail, $portalDeptByCode) {
            $app = $this->attachResolvedDepartments($app, $portalDeptByEmail, $portalDeptByCode);
            $app->can_modify = $this->canAccessOrModify($user, $app);
            $app->can_edit_delete = $this->canEditOrDeleteApplication($user, $app, $resolvedDept);
            return $app;
        });

        $users = $this->getSyncedHostUsers();
        $areaMatrixRows = $this->buildAreaMatrixRows($user, $resolvedDept);
        $conferenceRoomReservations = $this->getConferenceRoomReservations();

        return Inertia::render('VisitorApplications/Index', [
            'applications' => $applications,
            'users' => $users,
            'currentUserDepartment' => $resolvedDept,
            'areaMatrixRows' => $areaMatrixRows,
            'conferenceRoomReservations' => $conferenceRoomReservations,
        ]);
    }

    public function history()
    {
        /** @var \App\Models\User $user */
        $user = Auth::user();
        $resolvedDept = $this->getResolvedUserDepartment($user);
        [$portalDeptByEmail, $portalDeptByCode] = $this->getPortalDepartmentMaps();

        $threeMonthsAgo = now()->subMonths(3);

        $query = VisitorApplication::with(['applicant.department', 'host.department', 'visitors', 'approvals.approver'])
            ->where('id', '!=', 3)
            ->whereNotNull('actual_end_at')
            ->where('actual_end_at', '>=', $threeMonthsAgo);

        if ((int) ($user->is_admin ?? 0) !== 1) {
            if ($this->isHistoryDepartmentViewer($user)) {
                $userDeptId = $user->department_id;
                $hasApplicantDeptCol = Schema::hasColumn('users', 'department');

                $query->whereHas('applicant', function ($subQ) use ($userDeptId, $resolvedDept, $hasApplicantDeptCol, $portalDeptByEmail, $portalDeptByCode) {
                    if (!empty($userDeptId)) {
                        $subQ->where('department_id', $userDeptId);
                    } elseif (!empty($resolvedDept)) {
                        if ($hasApplicantDeptCol) {
                            $subQ->where('department', $resolvedDept);
                        } else {
                            $matchingEmails = collect($portalDeptByEmail)
                                ->filter(fn ($dept) => $dept === $resolvedDept)
                                ->keys()
                                ->all();
                            $matchingCodes = collect($portalDeptByCode)
                                ->filter(fn ($dept) => $dept === $resolvedDept)
                                ->keys()
                                ->all();

                            $subQ->where(function ($matchQ) use ($matchingEmails, $matchingCodes) {
                                $hasCond = false;
                                if (!empty($matchingEmails)) {
                                    $matchQ->whereIn(DB::raw('LOWER(email)'), $matchingEmails);
                                    $hasCond = true;
                                }
                                if (!empty($matchingCodes)) {
                                    if ($hasCond) {
                                        $matchQ->orWhereIn('employee_code', $matchingCodes);
                                    } else {
                                        $matchQ->whereIn('employee_code', $matchingCodes);
                                    }
                                    $hasCond = true;
                                }
                                if (!$hasCond) {
                                    $matchQ->whereRaw('1 = 0');
                                }
                            });
                        }
                    } else {
                        $subQ->whereRaw('1 = 0');
                    }
                });
            } else {
                $query->where('applicant_id', $user->id);
            }
        }

        $applications = $query->orderBy('actual_end_at', 'desc')->get()->map(function ($app) use ($user, $portalDeptByEmail, $portalDeptByCode) {
            $app->can_modify = $this->canAccessOrModify($user, $app);
            return $this->attachResolvedDepartments($app, $portalDeptByEmail, $portalDeptByCode);
        });

        return Inertia::render('VisitorApplications/History', [
            'applications' => $applications,
            'currentUserDepartment' => $resolvedDept,
        ]);
    }

    public function create()
    {
        /** @var \App\Models\User $user */
        $user = Auth::user();
        $resolvedDept = $this->getResolvedUserDepartment($user);

        $securityAreas = $this->getAccessibleSecurityAreas($user, $resolvedDept);
        $meetingRooms = $this->getAccessibleMeetingRooms($user, $resolvedDept);
        $users = $this->getSyncedHostUsers();
        $bookedSlots = $this->getBookedRoomSlots();
        $conferenceRoomReservations = $this->getConferenceRoomReservations();

        return Inertia::render('VisitorApplications/Create', [
            'users' => $users,
            'securityAreas' => $securityAreas,
            'meetingRooms' => $meetingRooms,
            'currentUserDepartment' => $resolvedDept,
            'bookedSlots' => $bookedSlots,
            'conferenceRoomReservations' => $conferenceRoomReservations,
        ]);
    }

    public function store(Request $request)
    {
        /** @var \App\Models\User $user */
        $user = Auth::user();
        $resolvedDept = $this->getResolvedUserDepartment($user);

        $validated = $request->validate([
            'host_id' => ['required', 'exists:users,id'],
            'start_at' => ['required', 'date'],
            'end_at' => ['nullable', 'date', 'after_or_equal:start_at'],
            'security_area' => ['required', 'string', 'max:50'],
            'room_name' => [
                'required',
                'string',
                'max:100',
                function ($attribute, $value, $fail) {
                    $inAreas = SecurityArea::where('name', $value)->exists();
                    $inRooms = false;
                    try {
                        $inRooms = MeetingRoom::where('name', $value)->exists();
                    } catch (\Throwable $e) {
                        report($e);
                    }
                    if (!$inAreas && !$inRooms) {
                        $fail('選択された入室先部屋名がマスタに存在しません。');
                    }
                },
            ],
            'company_name' => ['required', 'string', 'max:100'],
            'visitors' => ['required', 'array', 'min:1'],
            'visitors.*.name' => ['required', 'string', 'max:50'],
            'visitors.*.phone' => ['required', 'string', 'max:20'],
            'visitors.*.transportation' => ['required', 'in:train,bus,taxi,car,walk'],
        ]);

        if ((int) ($user->is_admin ?? 0) !== 1) {
            $accessibleAreas = $this->getAccessibleSecurityAreas($user, $resolvedDept);
            $accessibleRooms = $this->getAccessibleMeetingRooms($user, $resolvedDept);

            $allowedCodes = $accessibleAreas
                ->flatMap(fn ($a) => array_filter([
                    strtoupper(trim((string) ($a->code ?? ''))),
                    strtoupper(trim((string) ($a->security_level ?? ''))),
                ]))
                ->merge($accessibleRooms->map(fn ($r) => strtoupper(trim((string) ($r->security_level ?? '')))))
                ->filter()
                ->unique()
                ->values()
                ->all();

            if (!in_array(strtoupper(trim($validated['security_area'])), $allowedCodes, true)) {
                return back()->withErrors(['security_area' => '選択が許可されていないセキュリティエリアです。']);
            }

            $allowedRoomNames = $accessibleAreas->pluck('name')
                ->merge($accessibleRooms->pluck('name'))
                ->map(fn ($n) => trim((string) $n))
                ->filter()
                ->unique()
                ->values()
                ->all();

            if (!in_array(trim((string) $validated['room_name']), $allowedRoomNames, true)) {
                return back()->withInput()->withErrors([
                    'room_name' => '選択が許可されていない場所（エリアAまたは自部署以外の場所）です。',
                ]);
            }
        }

        $conferenceConflict = $this->findConferenceRoomConflictMessage(
            $validated['room_name'],
            $validated['start_at'],
            $validated['end_at'] ?? null
        );

        if ($conferenceConflict !== null) {
            return back()->withInput()->withErrors([
                'room_name' => $conferenceConflict,
            ]);
        }

        $conflictMessage = $this->findRoomConflictMessage(
            $validated['room_name'],
            $validated['start_at'],
            $validated['end_at'] ?? null
        );

        if ($conflictMessage !== null) {
            return back()->withInput()->withErrors([
                'room_name' => $conflictMessage,
            ]);
        }

        DB::transaction(function () use ($validated, $user) {
            $initialStatus = (strtoupper(trim($validated['security_area'])) === 'A') ? 'approved' : 'pending';

            $application = VisitorApplication::create([
                'applicant_id' => $user->id,
                'host_id' => $validated['host_id'],
                'start_at' => $validated['start_at'],
                'end_at' => $validated['end_at'] ?? null,
                'security_area' => $validated['security_area'],
                'room_name' => $validated['room_name'],
                'company_name' => $validated['company_name'],
                'status' => $initialStatus,
            ]);

            foreach ($validated['visitors'] as $v) {
                $application->visitors()->create($v);
            }
        });

        return redirect()->route('visitor-applications.index')->with('success', '訪問申請を登録しました。');
    }

    public function updateProgress(Request $request, VisitorApplication $application)
    {
        /** @var \App\Models\User $user */
        $user = Auth::user();

        if (!$this->canAccessOrModify($user, $application)) {
            abort(403, 'この申請の進捗を更新する権限がありません。');
        }

        $validated = $request->validate([
            'host_id' => ['required', 'exists:users,id'],
            'actual_start_at' => ['required', 'date'],
            'actual_end_at' => ['nullable', 'date', 'after_or_equal:actual_start_at'],
        ], [
            'actual_start_at.required' => '実際の開始日時は必須です。',
            'actual_end_at.after_or_equal' => '実際の終了日時は開始日時以降である必要があります。',
        ]);

        DB::transaction(function () use ($application, $validated) {
            $application->update([
                'host_id' => $validated['host_id'],
                'actual_start_at' => $validated['actual_start_at'],
                'actual_end_at' => $validated['actual_end_at'] ?? null,
            ]);
        });

        $message = empty($validated['actual_end_at'])
            ? '実績を仮登録しました。'
            : '実際の対応実績を登録し、対応を完了しました。';

        return redirect()->route('visitor-applications.index')->with('success', $message);
    }

    public function edit(VisitorApplication $application)
    {
        /** @var \App\Models\User $user */
        $user = Auth::user();
        $resolvedDept = $this->getResolvedUserDepartment($user);

        if (!$this->canAccessOrModify($user, $application)) {
            abort(403, 'この申請を編集する権限がありません。');
        }

        $application->load('visitors');

        $securityAreas = $this->getAccessibleSecurityAreas($user, $resolvedDept);
        $meetingRooms = $this->getAccessibleMeetingRooms($user, $resolvedDept);
        $users = $this->getSyncedHostUsers();
        $bookedSlots = $this->getBookedRoomSlots($application->id);
        $conferenceRoomReservations = $this->getConferenceRoomReservations();

        return Inertia::render('VisitorApplications/Edit', [
            'application' => $application,
            'securityAreas' => $securityAreas,
            'meetingRooms' => $meetingRooms,
            'users' => $users,
            'currentUserDepartment' => $resolvedDept,
            'bookedSlots' => $bookedSlots,
            'conferenceRoomReservations' => $conferenceRoomReservations,
        ]);
    }

    public function update(Request $request, VisitorApplication $application)
    {
        /** @var \App\Models\User $user */
        $user = Auth::user();
        $resolvedDept = $this->getResolvedUserDepartment($user);

        if (!$this->canAccessOrModify($user, $application)) {
            abort(403, 'この申請を更新する権限がありません。');
        }

        $validated = $request->validate([
            'host_id' => ['required', 'exists:users,id'],
            'start_at' => ['required', 'date'],
            'end_at' => ['nullable', 'date', 'after_or_equal:start_at'],
            'actual_start_at' => ['nullable', 'date'],
            'actual_end_at' => ['nullable', 'date', 'after_or_equal:actual_start_at'],
            'security_area' => ['required', 'string', 'max:50'],
            'room_name' => [
                'required',
                'string',
                'max:100',
                function ($attribute, $value, $fail) {
                    $inAreas = SecurityArea::where('name', $value)->exists();
                    $inRooms = false;
                    try {
                        $inRooms = MeetingRoom::where('name', $value)->exists();
                    } catch (\Throwable $e) {
                        report($e);
                    }
                    if (!$inAreas && !$inRooms) {
                        $fail('選択された入室先部屋名がマスタに存在しません。');
                    }
                },
            ],
            'company_name' => ['required', 'string', 'max:100'],
            'visitors' => ['required', 'array', 'min:1'],
            'visitors.*.name' => ['required', 'string', 'max:50'],
            'visitors.*.phone' => ['required', 'string', 'max:20'],
            'visitors.*.transportation' => ['required', 'in:train,bus,taxi,car,walk'],
        ]);

        if ((int) ($user->is_admin ?? 0) !== 1) {
            $accessibleAreas = $this->getAccessibleSecurityAreas($user, $resolvedDept);
            $accessibleRooms = $this->getAccessibleMeetingRooms($user, $resolvedDept);

            $allowedCodes = $accessibleAreas
                ->flatMap(fn ($a) => array_filter([
                    strtoupper(trim((string) ($a->code ?? ''))),
                    strtoupper(trim((string) ($a->security_level ?? ''))),
                ]))
                ->merge($accessibleRooms->map(fn ($r) => strtoupper(trim((string) ($r->security_level ?? '')))))
                ->filter()
                ->unique()
                ->values()
                ->all();

            if (!in_array(strtoupper(trim($validated['security_area'])), $allowedCodes, true)) {
                return back()->withErrors(['security_area' => '選択が許可されていないセキュリティエリアです。']);
            }

            $allowedRoomNames = $accessibleAreas->pluck('name')
                ->merge($accessibleRooms->pluck('name'))
                ->map(fn ($n) => trim((string) $n))
                ->filter()
                ->unique()
                ->values()
                ->all();

            if (!in_array(trim((string) $validated['room_name']), $allowedRoomNames, true)) {
                return back()->withInput()->withErrors([
                    'room_name' => '選択が許可されていない場所（エリアAまたは自部署以外の場所）です。',
                ]);
            }
        }

        $conferenceConflict = $this->findConferenceRoomConflictMessage(
            $validated['room_name'],
            $validated['start_at'],
            $validated['end_at'] ?? null
        );

        if ($conferenceConflict !== null) {
            return back()->withInput()->withErrors([
                'room_name' => $conferenceConflict,
            ]);
        }

        $conflictMessage = $this->findRoomConflictMessage(
            $validated['room_name'],
            $validated['start_at'],
            $validated['end_at'] ?? null,
            $application->id
        );

        if ($conflictMessage !== null) {
            return back()->withInput()->withErrors([
                'room_name' => $conflictMessage,
            ]);
        }

        DB::transaction(function () use ($application, $validated) {
            $application->update([
                'host_id' => $validated['host_id'],
                'start_at' => $validated['start_at'],
                'end_at' => $validated['end_at'] ?? null,
                'actual_start_at' => $validated['actual_start_at'] ?? null,
                'actual_end_at' => $validated['actual_end_at'] ?? null,
                'security_area' => $validated['security_area'],
                'room_name' => $validated['room_name'],
                'company_name' => $validated['company_name'],
            ]);

            $application->visitors()->delete();
            foreach ($validated['visitors'] as $v) {
                $application->visitors()->create($v);
            }
        });

        $redirectRoute = empty($validated['actual_end_at'])
            ? route('visitor-applications.index')
            : route('visitor-applications.history');

        return redirect($redirectRoute)->with('success', '訪問申請を更新しました。');
    }

    public function destroy(VisitorApplication $application)
    {
        /** @var \App\Models\User $user */
        $user = Auth::user();

        if (!$this->canAccessOrModify($user, $application)) {
            abort(403, 'この申請を削除する権限がありません。');
        }

        DB::transaction(function () use ($application) {
            $application->visitors()->delete();
            $application->approvals()->delete();
            $application->delete();
        });

        return redirect()->route('visitor-applications.index')->with('success', '訪問申請を削除しました。');
    }

    public function approvals()
    {
        /** @var \App\Models\User $user */
        $user = Auth::user();

        $pendingApps = VisitorApplication::with(['applicant.department', 'host.department', 'visitors', 'approvals.approver'])
            ->where('status', 'pending')
            ->get()
            ->filter(function ($app) use ($user) {
                return $this->approvalService->canApprove($user, $app);
            })->values();

        return Inertia::render('VisitorApplications/Approvals', [
            'pendingApplications' => $pendingApps,
        ]);
    }

    public function processApproval(Request $request, VisitorApplication $application)
    {
        /** @var \App\Models\User $user */
        $user = Auth::user();

        if (!$this->approvalService->canApprove($user, $application)) {
            abort(403, 'この申請に対する承認権限がありません。');
        }

        $validated = $request->validate([
            'status' => ['required', 'in:approved,rejected'],
            'comment' => ['nullable', 'string', 'max:500'],
        ]);

        DB::transaction(function () use ($user, $application, $validated) {
            $currentSteps = $application->approvals()->where('status', 'approved')->count();

            $application->approvals()->create([
                'approver_id' => $user->id,
                'approval_step' => $currentSteps + 1,
                'status' => $validated['status'],
                'comment' => $validated['comment'] ?? null,
                'acted_at' => now(),
            ]);

            if ($validated['status'] === 'rejected') {
                $application->update(['status' => 'rejected']);
            } else {
                if ($application->security_area === 'D' && $currentSteps === 0) {
                    $application->update(['status' => 'pending']);
                } else {
                    $application->update(['status' => 'approved']);
                }
            }
        });

        return redirect()->route('visitor-applications.approvals')->with('success', '承認処理を完了しました。');
    }
}
