<?php

use App\Http\Controllers\MobileEnterpriseMembersController;
use Illuminate\Support\Facades\Route;

Route::get('members', [MobileEnterpriseMembersController::class, 'index'])->name('members.index');
Route::patch('memberships/{membership}', [MobileEnterpriseMembersController::class, 'update'])->whereNumber('membership')
    ->middleware('throttle:20,1,mobile-enterprise-members-write')->name('memberships.update');
Route::delete('invitations/{invitation}', [MobileEnterpriseMembersController::class, 'revoke'])->whereNumber('invitation')
    ->middleware('throttle:20,1,mobile-enterprise-members-write')->name('invitations.revoke');
