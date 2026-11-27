<?php

namespace App\Enums;

enum OrganizationType: string
{
    case Platform = 'platform';
    case Region = 'region';
    case Province = 'province';
    case Lgu = 'lgu';
    case Enterprise = 'enterprise';
    case Research = 'research';

    /** @return list<MembershipRole> */
    public function roles(): array
    {
        return match ($this) {
            self::Platform => [MembershipRole::PlatformAdmin], self::Region => [MembershipRole::RegionalAdmin, MembershipRole::RegionalAnalyst],
            self::Province => [MembershipRole::ProvincialAdmin, MembershipRole::ProvincialAnalyst], self::Lgu => [MembershipRole::LguAdmin, MembershipRole::LguStaff],
            self::Enterprise => [MembershipRole::EnterpriseOwner, MembershipRole::EnterpriseStaff], self::Research => [MembershipRole::Researcher],
        };
    }
}
