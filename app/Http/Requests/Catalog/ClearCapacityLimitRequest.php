<?php

namespace App\Http\Requests\Catalog;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;

class ClearCapacityLimitRequest extends FormRequest
{
    public function authorize(): bool
    {
        return Gate::allows('access-capacity-planning');
    }
}
