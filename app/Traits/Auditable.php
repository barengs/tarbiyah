<?php

namespace App\Traits;

use Spatie\Activitylog\Contracts\Activity;
use Spatie\Activitylog\Models\Concerns\LogsActivity;
use Spatie\Activitylog\Support\LogOptions;

trait Auditable
{
    use LogsActivity;

    public function getActivitylogOptions(): LogOptions
    {
        $modelLabel = class_basename($this);

        return LogOptions::defaults()
            ->logAll()
            ->logExcept(['updated_at', 'created_at', 'deleted_at', 'password', 'remember_token'])
            ->logOnlyDirty()
            ->dontLogEmptyChanges()
            ->useLogName(property_exists($this, 'auditLogName') ? $this->auditLogName : 'data_changes')
            ->setDescriptionForEvent(function (string $eventName) use ($modelLabel) {
                $action = match ($eventName) {
                    'created' => 'menambahkan',
                    'updated' => 'memperbarui',
                    'deleted' => 'menghapus',
                    'restored' => 'memulihkan',
                    default => $eventName,
                };

                return ucfirst($action)." data {$modelLabel}";
            });
    }

    public function tapActivity(Activity $activity, string $eventName): void
    {
        if (! app()->runningInConsole() && request()) {
            $properties = $activity->properties ? $activity->properties->toArray() : [];
            $properties['ip_address'] = request()->ip();
            $properties['user_agent'] = request()->userAgent();
            $activity->properties = collect($properties);
        }
    }
}
