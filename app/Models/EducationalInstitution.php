<?php

namespace App\Models;

use App\Traits\Auditable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class EducationalInstitution extends Model
{
    use HasFactory, SoftDeletes, Auditable;

    protected $guarded = ['id'];

    protected $casts = [
        'progression_type' => 'string',
    ];

    protected $appends = ['logo_url', 'letterhead_url', 'headmaster_signature_url', 'stamp_url'];

    private function resolvePublicAssetUrl(?string $path): ?string
    {
        if (empty($path)) {
            return null;
        }
        if (str_starts_with($path, 'http://') || str_starts_with($path, 'https://') || str_starts_with($path, '/')) {
            return $path;
        }

        return asset('storage/'.ltrim($path, '/'));
    }

    public function getLogoUrlAttribute(): ?string
    {
        return $this->resolvePublicAssetUrl($this->logo);
    }

    public function getLetterheadUrlAttribute(): ?string
    {
        return $this->resolvePublicAssetUrl($this->letterhead);
    }

    public function getHeadmasterSignatureUrlAttribute(): ?string
    {
        return $this->resolvePublicAssetUrl($this->headmaster_signature);
    }

    public function getStampUrlAttribute(): ?string
    {
        return $this->resolvePublicAssetUrl($this->stamp);
    }

    public function program()
    {
        return $this->belongsTo(Program::class, 'program_id');
    }

    public function educationType()
    {
        return $this->belongsTo(EducationType::class, 'education_type_id');
    }

    public function educations()
    {
        return $this->hasMany(Education::class, 'educational_institution_id');
    }

    public function classes()
    {
        return $this->hasMany(EducationClass::class, 'educational_institution_id');
    }

    public function classGroups()
    {
        return $this->hasMany(ClassGroup::class, 'educational_institution_id');
    }

    public function classrooms()
    {
        return $this->hasMany(Classroom::class, 'educational_institution_id');
    }

    public function headmaster()
    {
        return $this->belongsTo(Teacher::class, 'headmaster_id');
    }

    public function studies()
    {
        return $this->hasMany(Study::class, 'educational_institution_id');
    }

    public function organizationStructures()
    {
        return $this->hasMany(OrganizationStructure::class, 'educational_institution_id')
            ->orderByDesc('is_active')
            ->orderByDesc('id');
    }

    public function lessonHours()
    {
        return $this->hasMany(LessonHour::class, 'educational_institution_id');
    }
}
