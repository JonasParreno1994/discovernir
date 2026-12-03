<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class FlashToastTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_saved_change_message_is_sent_to_the_next_page_as_a_toast(): void
    {
        $this->actingAs(User::factory()->create())
            ->withSession(['success' => 'Account deleted.'])
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->hasFlash('toast.type', 'success')
                ->hasFlash('toast.message', 'Account deleted.'));
    }

    public function test_a_problem_is_shown_instead_of_a_success_message(): void
    {
        $this->actingAs(User::factory()->create())
            ->withSession(['success' => 'Saved.', 'error' => 'The file could not be read.'])
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->hasFlash('toast.type', 'error')
                ->hasFlash('toast.message', 'The file could not be read.'));
    }

    public function test_pages_without_a_message_send_no_toast(): void
    {
        $this->actingAs(User::factory()->create())
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->missingFlash('toast'));
    }

    public function test_the_lgu_registration_page_keeps_its_message_on_the_page(): void
    {
        $message = 'Your application is awaiting NIR Tourism approval.';

        $this->withSession(['success' => $message])
            ->get(route('register'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->missingFlash('toast')
                ->where('flash.success', $message));
    }
}
