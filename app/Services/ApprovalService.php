<?php

namespace App\Services;

use App\Models\User;
use App\Models\VisitorApplication;

class ApprovalService
{
    /**
     * ユーザーが指定申請に対する承認可能権限を持っているか判定
     */
    public function canApprove(User $user, VisitorApplication $application): bool
    {
        if ($application->status === 'approved' || $application->status === 'rejected') {
            return false;
        }

        $applicant = $application->applicant;

        switch ($application->security_area) {
            case 'A':
                return false; // 自動承認のため手動承認なし

            case 'B':
                // 申請者と同じ部署以外のユーザー かつ 申請者本人以外
                return ($user->department_id !== $applicant->department_id) && ($user->id !== $applicant->id);

            case 'C':
                // システム部 入室許可担当者
                return $user->role === 'sys_approver';

            case 'D':
                // 1段階目：sys_approver / 2段階目：sys_manager
                $approvalCount = $application->approvals()->where('status', 'approved')->count();
                if ($approvalCount === 0) {
                    return $user->role === 'sys_approver';
                } elseif ($approvalCount === 1) {
                    return $user->role === 'sys_manager';
                }
                return false;
        }

        return false;
    }
}
