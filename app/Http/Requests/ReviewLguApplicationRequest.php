<?php

namespace App\Http\Requests;

use App\Models\LguApplication;
use App\Services\LguApplications;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;

class ReviewLguApplicationRequest extends FormRequest
{
    public function authorize(): bool
    {
        $application = $this->route('application');

        return $application instanceof LguApplication && Gate::allows('review', $application);
    }

    /** @return array<string,mixed> */
    public function rules(): array
    {
        return app(LguApplications::class)->reviewRules();
    }
}
