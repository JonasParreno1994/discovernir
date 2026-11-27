<?php

namespace App\Actions;

use App\Enums\LguApplicationStatus;
use App\Models\LguApplication;
use App\Models\User;
use App\Services\Audit;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Throwable;

class SubmitLguApplication
{
    public function __construct(private Audit $audit) {}

    /** @param array<string,mixed> $data */
    public function submit(array $data): LguApplication
    {
        $disk = Storage::disk('lgu-verification');
        $path = $disk->putFile('documents', $data['verification_id']);
        abort_if($path === false, 503);

        try {
            return DB::transaction(function () use ($data, $path) {
                try {
                    $user = User::create(['name' => $data['name'], 'email' => $data['email'], 'password' => $data['password']]);
                } catch (UniqueConstraintViolationException) {
                    throw ValidationException::withMessages(['email' => 'This email is already in use.']);
                }
                $application = LguApplication::create([
                    'user_id' => $user->id,
                    'lgu_id' => $data['lgu_id'],
                    'submission_email' => $user->email,
                    'zip_code' => $data['zip_code'],
                    'personnel_name' => $data['name'],
                    'verification_id_path' => $path,
                    'status' => LguApplicationStatus::Pending,
                ]);
                $this->audit->record($user, 'lgu_application.submitted', $application, metadata: ['lgu_id' => $application->lgu_id]);

                return $application;
            });
        } catch (Throwable $exception) {
            $disk->delete($path);

            throw $exception;
        }
    }
}
