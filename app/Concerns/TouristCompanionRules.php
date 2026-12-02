<?php

namespace App\Concerns;

trait TouristCompanionRules
{
    public const MAX_COMPANIONS = 50;

    /** @return list<string> */
    protected function birthdateRules(): array
    {
        return ['bail', 'required', 'date_format:Y-m-d', 'after_or_equal:1900-01-01', 'before_or_equal:'.now('Asia/Manila')->toDateString()];
    }

    /** @return list<string> */
    protected function contactNumberRules(): array
    {
        return ['bail', 'required', 'string', 'max:32', 'regex:/^\+?[0-9 ()-]+$/D', 'regex:/(?:[0-9][ ()-]*){7}/'];
    }

    /** @return array<string, mixed> */
    protected function companionRules(): array
    {
        return [
            'companions' => ['sometimes', 'array', 'list', 'max:'.self::MAX_COMPANIONS],
            'companions.*' => ['required', 'array:name,birthdate,contact_number'],
            'companions.*.name' => $this->nameRules(),
            'companions.*.birthdate' => $this->birthdateRules(),
            'companions.*.contact_number' => $this->contactNumberRules(),
        ];
    }
}
