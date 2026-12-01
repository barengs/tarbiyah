<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('educational_institutions', function (Blueprint $table) {
            if (! Schema::hasColumn('educational_institutions', 'headmaster_signature')) {
                $table->string('headmaster_signature')->nullable()->after('letterhead');
            }
            if (! Schema::hasColumn('educational_institutions', 'stamp')) {
                $table->string('stamp')->nullable()->after('headmaster_signature');
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('educational_institutions', function (Blueprint $table) {
            $cols = [];
            if (Schema::hasColumn('educational_institutions', 'headmaster_signature')) {
                $cols[] = 'headmaster_signature';
            }
            if (Schema::hasColumn('educational_institutions', 'stamp')) {
                $cols[] = 'stamp';
            }
            if (! empty($cols)) {
                $table->dropColumn($cols);
            }
        });
    }
};
