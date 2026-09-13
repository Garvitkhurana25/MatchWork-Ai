import { useState } from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { Briefcase, LaptopCode, UserCheck } from 'lucide-react';

const cn = (...inputs) => twMerge(clsx(inputs));

const ROLES = [
  {
    value: 'FREELANCER',
    label: 'Freelancer',
    description: 'I want to find projects and get hired',
    icon: LaptopCode,
    color: 'blue',
  },
  {
    value: 'CLIENT',
    label: 'Client',
    description: 'I want to hire talent for my projects',
    icon: Briefcase,
    color: 'purple',
  },
];

const colorClasses = {
  blue: {
    bg: 'bg-blue-50',
    border: 'border-blue-200',
    text: 'text-blue-700',
    hover: 'hover:bg-blue-100',
    ring: 'focus:ring-blue-500',
    icon: 'text-blue-600',
    activeBg: 'bg-blue-600',
    activeText: 'text-white',
    activeBorder: 'border-blue-600',
    activeIcon: 'text-white',
  },
  purple: {
    bg: 'bg-purple-50',
    border: 'border-purple-200',
    text: 'text-purple-700',
    hover: 'hover:bg-purple-100',
    ring: 'focus:ring-purple-500',
    icon: 'text-purple-600',
    activeBg: 'bg-purple-600',
    activeText: 'text-white',
    activeBorder: 'border-purple-600',
    activeIcon: 'text-white',
  },
};

export function RoleToggle({ value, onChange, className }) {
  return (
    <div
      className={cn('flex gap-3', className)}
      role="radiogroup"
      aria-label="Select your role"
    >
      {ROLES.map((role) => {
        const isSelected = value === role.value;
        const colors = colorClasses[role.color];
        const Icon = role.icon;

        return (
          <label
            key={role.value}
            className={cn(
              'relative flex-1 cursor-pointer transition-all duration-200',
              'group'
            )}
          >
            <input
              type="radio"
              name="role"
              value={role.value}
              checked={isSelected}
              onChange={() => onChange(role.value)}
              className="sr-only"
              aria-describedby={`${role.value}-desc`}
            />
            <div
              className={cn(
                'relative p-6 rounded-xl border-2 transition-all duration-200',
                'flex flex-col items-center text-center min-h-[140px]',
                isSelected
                  ? `${colors.activeBg} ${colors.activeBorder} ${colors.activeText} shadow-lg`
                  : `${colors.bg} ${colors.border} ${colors.text} ${colors.hover} shadow-sm`,
                'focus-within:ring-2 focus-within:ring-offset-2',
                colors.ring
              )}
            >
              <div
                className={cn(
                  'w-14 h-14 rounded-xl flex items-center justify-center mb-3 transition-colors',
                  isSelected ? colors.activeBg : `${colors.bg} ${colors.border}`,
                  'group-focus-within:ring-2 group-focus-within:ring-offset-2'
                )}
              >
                <Icon
                  className={cn(
                    'w-7 h-7 transition-colors',
                    isSelected ? colors.activeIcon : colors.icon
                  )}
                  aria-hidden="true"
                />
              </div>
              <div className="text-center">
                <h3 className="font-semibold text-lg transition-colors">
                  {role.label}
                </h3>
                <p
                  id={`${role.value}-desc`}
                  className="mt-1 text-sm opacity-80 transition-colors"
                >
                  {role.description}
                </p>
              </div>
              {/* Checkmark indicator when selected */}
              {isSelected && (
                <div className="absolute -top-2 -right-2 w-6 h-6">
                  <UserCheck
                    className={cn('w-full h-full', colors.activeIcon)}
                    fill="currentColor"
                    stroke="currentColor"
                  />
                </div>
              )}
            </div>
          </label>
        );
      })}
    </div>
  );
}

/**
 * Simpler tab-style role selector for compact spaces
 */
export function RoleTabs({ value, onChange, className }) {
  return (
    <div
      className={cn('flex rounded-lg bg-gray-100 p-1', className)}
      role="radiogroup"
      aria-label="Select your role"
    >
      {ROLES.map((role) => {
        const isSelected = value === role.value;
        const colors = colorClasses[role.color];

        return (
          <label
            key={role.value}
            className={cn(
              'flex-1 flex items-center justify-center gap-2 px-4 py-3',
              'rounded-md font-medium text-sm transition-all duration-200',
              'cursor-pointer select-none',
              isSelected
                ? `${colors.activeBg} ${colors.activeText} shadow-sm`
                : `${colors.text} hover:text-gray-700`
            )}
          >
            <input
              type="radio"
              name="role-tabs"
              value={role.value}
              checked={isSelected}
              onChange={() => onChange(role.value)}
              className="sr-only"
            />
            <span className="capitalize">{role.label.toLowerCase()}</span>
          </label>
        );
      })}
    </div>
  );
}