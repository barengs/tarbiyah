<?php

namespace App\Models;

use App\Traits\Auditable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class OrganizationStructureMember extends Model
{
    use HasFactory, Auditable;

    protected $guarded = ['id'];

    protected $casts = [
        'sort_order' => 'integer',
    ];

    public function structure()
    {
        return $this->belongsTo(OrganizationStructure::class, 'organization_structure_id');
    }

    public function teacher()
    {
        return $this->belongsTo(Teacher::class, 'teacher_id');
    }

    public function positionMaster()
    {
        return $this->belongsTo(Position::class, 'position_id');
    }

    public function parent()
    {
        return $this->belongsTo(OrganizationStructureMember::class, 'parent_id');
    }

    public function children()
    {
        return $this->hasMany(OrganizationStructureMember::class, 'parent_id')
            ->orderBy('sort_order')
            ->orderBy('id');
    }
}
