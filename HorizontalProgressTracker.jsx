import { Check, Gift } from 'lucide-react';
import './horizontalProgressTracker.css';

const milestones = [
  { percent: 0, label: 'Start' },
  { percent: 25, label: '25%' },
  { percent: 50, label: 'Halfway' },
  { percent: 75, label: '75%' },
  { percent: 100, label: 'Reward' },
];

const formatPoints = (value) => new Intl.NumberFormat().format(value);

export default function HorizontalProgressTracker({
  taskTitle,
  currentPoints = 0,
  targetPoints,
  discountPercent,
  onGoalClick,
  disabled = false,
}) {
  const current = Math.max(0, Number(currentPoints) || 0);
  const target = Number(targetPoints) || 0;
  const hasGoal = target > 0;
  const progress = hasGoal ? Math.min(100, Math.round(current / target * 100)) : 0;
  const reached = hasGoal && current >= target;
  const activeStep = reached ? milestones.length - 1 : Math.floor(progress / 25);
  const rewardLabel = `${discountPercent}% off`;

  return (
    <div className="horizontal-progress-tracker" role="group" aria-label={`${taskTitle} discount goals`}>
      <div className="horizontal-progress-tracker__heading">
        <span>{hasGoal ? `${formatPoints(current)} / ${formatPoints(target)} points` : `${formatPoints(current)} points earned`}</span>
        <strong>{hasGoal ? `${progress}% complete` : 'Goal not set'}</strong>
      </div>
      <div className="horizontal-progress-tracker__track">
        <div
          className="horizontal-progress-tracker__rail"
          role={hasGoal ? 'progressbar' : undefined}
          aria-label={hasGoal ? `${taskTitle} points progress` : undefined}
          aria-valuemin={hasGoal ? 0 : undefined}
          aria-valuemax={hasGoal ? target : undefined}
          aria-valuenow={hasGoal ? Math.min(current, target) : undefined}
          aria-valuetext={hasGoal ? `${formatPoints(current)} of ${formatPoints(target)} points toward ${rewardLabel}` : undefined}
        >
          <span style={{ width: `${progress}%` }} />
        </div>
        <div className="horizontal-progress-tracker__steps">
          {milestones.map(({ percent, label }, index) => {
            const state = !hasGoal ? 'is-pending' : index < activeStep ? 'is-complete' : index === activeStep ? 'is-active' : 'is-pending';
            const marker = (
              <>
                <span className="horizontal-progress-tracker__circle" aria-hidden="true">
                  {index < activeStep ? <Check size={17} strokeWidth={3} /> : percent === 100 && reached ? <Gift size={16} /> : index + 1}
                </span>
                <span className="horizontal-progress-tracker__label" aria-hidden="true">{label}</span>
              </>
            );
            return percent === 100 ? (
              <button
                key={percent}
                type="button"
                className={`horizontal-progress-tracker__step horizontal-progress-tracker__step-button ${state}`}
                aria-label={hasGoal ? `${taskTitle}: ${formatPoints(target)} points for ${rewardLabel}${reached ? ', goal reached. Click to redeem' : `, ${formatPoints(target - current)} more points needed`}` : `${taskTitle}: no discount goal set`}
                title={hasGoal ? `${formatPoints(target)} points · ${rewardLabel}` : 'No discount goal set'}
                disabled={disabled || !hasGoal}
                onClick={onGoalClick}
              >
                {marker}
              </button>
            ) : (
              <span key={percent} className={`horizontal-progress-tracker__step ${state}`} aria-hidden="true">
                {marker}
              </span>
            );
          })}
        </div>
      </div>
      <p className="horizontal-progress-tracker__status">
        {!hasGoal ? 'The partner has not set a discount goal for this task yet.' : reached ? `${rewardLabel} unlocked — select Reward to redeem` : `${formatPoints(target - current)} points to ${rewardLabel}`}
      </p>
    </div>
  );
}
