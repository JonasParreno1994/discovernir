<?php

namespace App\Listeners;

use Illuminate\Cache\Events\CacheFlushed;
use Illuminate\Cache\Events\CacheFlushFailed;
use Illuminate\Cache\Events\KeyForgetFailed;
use Illuminate\Cache\Events\KeyForgotten;
use Illuminate\Cache\Events\KeyWriteFailed;
use Illuminate\Cache\Events\KeyWritten;
use Illuminate\Support\Facades\DB;

class RecordCacheEvent
{
    public function handle(KeyWritten|KeyWriteFailed|KeyForgotten|KeyForgetFailed|CacheFlushed|CacheFlushFailed $event): void
    {
        $operation = match (true) {
            $event instanceof KeyWritten => 'Write',
            $event instanceof KeyWriteFailed => 'Write failed',
            $event instanceof KeyForgotten => 'Remove',
            $event instanceof KeyForgetFailed => 'Remove failed',
            $event instanceof CacheFlushed => 'Flush',
            $event instanceof CacheFlushFailed => 'Flush failed',
        };

        $this->record($operation, $event->storeName);
    }

    public function cleared(?string $store): void
    {
        $this->record('Flush', $store ?? config('cache.default'));
    }

    private function record(string $operation, ?string $store): void
    {
        rescue(fn () => DB::transaction(fn () => DB::table('cache_logs')->insert([
            'operation' => $operation,
            'store' => $store,
        ])));
    }
}
