<?php

namespace App\Models;

use App\Traits\Auditable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class ReportCard extends Model
{
    use HasFactory, Auditable;

    protected $guarded = ['id'];

    protected $casts = [
        'average_score'      => 'decimal:2',
        'previous_average'   => 'decimal:2',
        'grades_summary'     => 'array',
        'attendance_summary' => 'array',
        'is_published'       => 'boolean',
    ];

    public function academicYear()
    {
        return $this->belongsTo(AcademicYear::class);
    }

    public function academicQuarter()
    {
        return $this->belongsTo(AcademicQuarter::class, 'academic_quarter_id');
    }

    public function classGroup()
    {
        return $this->belongsTo(ClassGroup::class);
    }

    public function student()
    {
        return $this->belongsTo(Student::class);
    }

    public function homeroomTeacher()
    {
        return $this->belongsTo(Teacher::class, 'homeroom_teacher_id');
    }
}
