<?php

return [
    'account_status_reasons' => ['access_review', 'access_removed', 'access_restored'],
    'administrator' => [
        'email' => env('NIR_ADMIN_EMAIL'),
        'name' => env('NIR_ADMIN_NAME'),
        'password' => env('NIR_ADMIN_PASSWORD'),
        'reset_password' => env('NIR_ADMIN_RESET_PASSWORD', false),
        'allow_local_password' => env('NIR_ADMIN_ALLOW_LOCAL_PASSWORD', false),
        'region_psgc_code' => env('NIR_ADMIN_REGION_PSGC_CODE'),
    ],
];
