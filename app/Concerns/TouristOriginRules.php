<?php

namespace App\Concerns;

trait TouristOriginRules
{
    /** @return array<string, list<string>> */
    protected function originRules(): array
    {
        return [
            'origin' => ['required', 'array:type,country,province,municipality'],
            'origin.type' => ['required', 'in:domestic,foreign'],
            'origin.country' => ['exclude_unless:origin.type,foreign', 'required', 'string', 'max:120', 'not_regex:/^(?:the )?philippines$|^phl?$/i'],
            'origin.province' => ['exclude_unless:origin.type,domestic', 'required', 'string', 'max:120'],
            'origin.municipality' => ['exclude_unless:origin.type,domestic', 'required', 'string', 'max:120'],
        ];
    }
}
