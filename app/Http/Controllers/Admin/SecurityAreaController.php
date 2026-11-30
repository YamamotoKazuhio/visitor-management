<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\MeetingRoom;
use App\Models\SecurityArea;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\StreamedResponse;

class SecurityAreaController extends Controller
{
    public function index()
    {
        $areas = SecurityArea::orderBy('code')->orderBy('id')->get();

        $meetingRooms = collect();
        try {
            $meetingRooms = MeetingRoom::orderBy('id')->get();
        } catch (\Throwable $e) {
            report($e);
        }

        return Inertia::render('Admin/Areas/Index', [
            'areas' => $areas,
            'meetingRooms' => $meetingRooms,
        ]);
    }

    public function create()
    {
        return Inertia::render('Admin/Areas/Create');
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'code' => 'required|string|max:50|unique:security_areas,code',
            'security_level' => 'nullable|string|max:50',
            'department' => 'nullable|string|max:100',
            'area' => 'nullable|string|max:100',
            'name' => 'required|string|max:255',
            'description' => 'nullable|string',
        ]);

        SecurityArea::create($validated);

        return redirect()->route('admin.areas.index')->with('success', 'セキュリティエリアを登録しました。');
    }

    public function edit(SecurityArea $area)
    {
        return Inertia::render('Admin/Areas/Edit', [
            'area' => $area,
        ]);
    }

    public function update(Request $request, SecurityArea $area)
    {
        $validated = $request->validate([
            'code' => 'required|string|max:50|unique:security_areas,code,' . $area->id,
            'security_level' => 'nullable|string|max:50',
            'department' => 'nullable|string|max:100',
            'area' => 'nullable|string|max:100',
            'name' => 'required|string|max:255',
            'description' => 'nullable|string',
        ]);

        $area->update($validated);

        return redirect()->route('admin.areas.index')->with('success', 'セキュリティエリア情報を更新しました。');
    }

    public function destroy(SecurityArea $area)
    {
        $area->delete();

        return redirect()->route('admin.areas.index')->with('success', 'セキュリティエリアを削除しました。');
    }

    public function export(): StreamedResponse
    {
        $fileName = 'security_areas_' . now()->format('Ymd_His') . '.csv';
        $areas = SecurityArea::orderBy('code')->orderBy('id')->get();

        return response()->streamDownload(function () use ($areas) {
            $handle = fopen('php://output', 'w');

            // Excelでの文字化け防止用 UTF-8 BOM
            fwrite($handle, "\xEF\xBB\xBF");

            fputcsv($handle, [
                'id',
                'code',
                'security_level',
                'department',
                'area',
                'name',
                'description',
            ]);

            foreach ($areas as $row) {
                fputcsv($handle, [
                    $row->id,
                    $row->code,
                    $row->security_level,
                    $row->department,
                    $row->area,
                    $row->name,
                    $row->description,
                ]);
            }

            fclose($handle);
        }, $fileName, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    public function import(Request $request)
    {
        $request->validate([
            'file' => ['required', 'file', 'mimes:csv,txt', 'max:5120'],
        ], [
            'file.required' => 'インポートするCSVファイルを選択してください。',
            'file.file' => '有効なファイルを指定してください。',
            'file.mimes' => 'CSVファイル（.csv / .txt）を選択してください。',
            'file.max' => 'ファイルサイズは5MB以下にしてください。',
        ]);

        $path = $request->file('file')->getRealPath();
        $handle = fopen($path, 'r');

        if ($handle === false) {
            return back()->withErrors(['file' => 'CSVファイルを開けませんでした。']);
        }

        $header = null;
        $rows = [];

        while (($line = fgetcsv($handle)) !== false) {
            if (count($line) === 1 && trim((string) $line[0]) === '') {
                continue;
            }

            if ($header === null) {
                $line[0] = preg_replace('/^\xEF\xBB\xBF/', '', (string) $line[0]);
                $header = array_map(fn ($col) => strtolower(trim((string) $col)), $line);
                continue;
            }

            $record = [];
            foreach ($header as $index => $colName) {
                if ($colName === '') {
                    continue;
                }
                $record[$colName] = isset($line[$index]) ? trim((string) $line[$index]) : '';
            }

            if (!empty($record['name'])) {
                $rows[] = $record;
            }
        }

        fclose($handle);

        if (empty($rows)) {
            return back()->withErrors(['file' => '取り込み可能なデータ行（名称 name が入力された行）が見つかりませんでした。']);
        }

        $importedCount = 0;

        DB::transaction(function () use ($rows, &$importedCount) {
            foreach ($rows as $idx => $item) {
                $targetId = (!empty($item['id']) && is_numeric($item['id'])) ? (int) $item['id'] : null;
                $existing = $targetId ? SecurityArea::find($targetId) : null;

                $rawLevel = $item['security_level'] ?? '';
                $rawCode = $item['code'] ?? '';

                $baseCode = $rawCode !== ''
                    ? $rawCode
                    : ($rawLevel !== '' ? $rawLevel : 'AREA_' . now()->format('YmdHis') . '_' . ($idx + 1));

                $code = $baseCode;
                $codeQuery = SecurityArea::where('code', $code);
                if ($existing) {
                    $codeQuery->where('id', '!=', $existing->id);
                }
                if ($codeQuery->exists()) {
                    $suffix = 1;
                    while (
                        SecurityArea::where('code', $baseCode . '_' . $suffix)
                            ->when($existing, fn ($q) => $q->where('id', '!=', $existing->id))
                            ->exists()
                    ) {
                        $suffix++;
                    }
                    $code = $baseCode . '_' . $suffix;
                }

                $payload = [
                    'code' => $code,
                    'security_level' => $rawLevel !== '' ? $rawLevel : ($rawCode !== '' ? $rawCode : 'A'),
                    'department' => ($item['department'] ?? '') !== '' ? $item['department'] : null,
                    'area' => ($item['area'] ?? '') !== '' ? $item['area'] : null,
                    'name' => $item['name'],
                    'description' => ($item['description'] ?? '') !== '' ? $item['description'] : null,
                ];

                if ($existing) {
                    $existing->update($payload);
                } else {
                    SecurityArea::create($payload);
                }

                $importedCount++;
            }
        });

        return redirect()
            ->route('admin.areas.index')
            ->with('success', $importedCount . '件のセキュリティエリアをインポートしました。');
    }
}