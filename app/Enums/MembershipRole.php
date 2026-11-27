<?php

namespace App\Enums;

enum MembershipRole: string
{
    case PlatformAdmin = 'platform_admin';
    case RegionalAdmin = 'regional_admin';
    case ProvincialAdmin = 'provincial_admin';
    case RegionalAnalyst = 'regional_analyst';
    case ProvincialAnalyst = 'provincial_analyst';
    case LguAdmin = 'lgu_admin';
    case LguStaff = 'lgu_staff';
    case EnterpriseOwner = 'enterprise_owner';
    case EnterpriseStaff = 'enterprise_staff';
    case Researcher = 'researcher';
}
