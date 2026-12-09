import { useTranslation } from "react-i18next";
import {
  evaluatePasswordStrength,
  type PasswordStrengthLevel,
} from "../utils/passwordStrength";

interface PasswordStrengthMeterProps {
  password: string;
}

const BAR_COLORS: Record<PasswordStrengthLevel, string> = {
  weak: "bg-red-500",
  fair: "bg-amber-500",
  good: "bg-sky-500",
  strong: "bg-emerald-500",
};

const TEXT_COLORS: Record<PasswordStrengthLevel, string> = {
  weak: "text-red-600 dark:text-red-400",
  fair: "text-amber-600 dark:text-amber-400",
  good: "text-sky-600 dark:text-sky-400",
  strong: "text-emerald-600 dark:text-emerald-400",
};

export function PasswordStrengthMeter({ password }: PasswordStrengthMeterProps) {
  const { t } = useTranslation();

  if (!password) return null;

  const { score, level } = evaluatePasswordStrength(password);

  return (
    <div className="mt-1.5 space-y-1" aria-live="polite">
      <div className="grid grid-cols-4 gap-1">
        {[1, 2, 3, 4].map((segment) => (
          <div
            key={segment}
            className={`h-1 rounded-full transition-colors ${
              segment <= score
                ? BAR_COLORS[level]
                : "bg-zinc-200 dark:bg-zinc-800"
            }`}
          />
        ))}
      </div>
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-zinc-500 dark:text-zinc-400">
          {t("password_strength.label")}
        </span>
        <span className={`font-medium ${TEXT_COLORS[level]}`}>
          {t(`password_strength.${level}`)}
        </span>
      </div>
    </div>
  );
}
