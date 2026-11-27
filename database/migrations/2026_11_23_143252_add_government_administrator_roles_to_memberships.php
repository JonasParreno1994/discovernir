<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        DB::statement("ALTER TABLE organization_memberships DROP CONSTRAINT membership_role, ADD CONSTRAINT membership_role CHECK (role IN ('platform_admin','regional_admin','provincial_admin','regional_analyst','provincial_analyst','lgu_admin','lgu_staff','enterprise_owner','enterprise_staff','researcher'))");
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (DB::table('organization_memberships')->whereIn('role', ['regional_admin', 'provincial_admin'])->exists()) {
            throw new RuntimeException('Reassign government administrator memberships explicitly before rolling back this migration. No roles were changed.');
        }
        DB::statement("ALTER TABLE organization_memberships DROP CONSTRAINT membership_role, ADD CONSTRAINT membership_role CHECK (role IN ('platform_admin','regional_analyst','provincial_analyst','lgu_admin','lgu_staff','enterprise_owner','enterprise_staff','researcher'))");
    }
};
