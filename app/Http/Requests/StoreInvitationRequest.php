<?php

namespace App\Http\Requests;

class StoreInvitationRequest extends StoreMembershipRequest
{
    /** @return array<string,mixed> */
    public function rules(): array
    {
        $rules = parent::rules();
        $rules['email'] = ['required', 'email', 'max:255'];
        unset($rules['status']);

        return $rules;
    }
}
