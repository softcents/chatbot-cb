<?php

namespace App\Modules\AI\Services;

use Illuminate\Support\Facades\Log;
use Symfony\Component\Process\Process;

class SpeechToTextService
{
    private string $pythonBinary = '/opt/whisper-env/bin/python3';
    private string $scriptPath = '/opt/whisper-env/transcribe.py';

    public function transcribe(string $audioPath): ?string
    {
        // If audioPath is a full URL, resolve to local storage file path
        if (filter_var($audioPath, FILTER_VALIDATE_URL)) {
            $parsed = parse_url($audioPath, PHP_URL_PATH);
            $relative = preg_replace('#^/?storage/#', '', $parsed);
            $fullPath = storage_path('app/public/' . $relative);
            if (file_exists($fullPath)) {
                $audioPath = $fullPath;
            }
        }

        // Check storage/app/public if not an absolute path
        if (! file_exists($audioPath)) {
            $relative = preg_replace('#^/?storage/#', '', $audioPath);
            $fullPath = storage_path('app/public/' . $relative);
            if (file_exists($fullPath)) {
                $audioPath = $fullPath;
            } else {
                return null;
            }
        }

        if (filesize($audioPath) < 100) {
            return null;
        }

        try {
            $process = new Process([
                $this->pythonBinary,
                $this->scriptPath,
                $audioPath,
            ]);
            $process->setTimeout(90);
            $process->run();

            if (! $process->isSuccessful()) {
                Log::warning('Whisper STT process failed', [
                    'error' => $process->getErrorOutput(),
                    'path' => $audioPath,
                ]);
                return null;
            }

            $output = trim($process->getOutput());
            $json = json_decode($output, true);

            if (! empty($json['text'])) {
                Log::info('Whisper STT transcribed successfully', [
                    'text' => $json['text'],
                    'duration' => $json['duration'] ?? 0,
                    'lang' => $json['language'] ?? 'unknown',
                ]);
                return trim($json['text']);
            }
        } catch (\Throwable $e) {
            Log::warning('SpeechToTextService exception: ' . $e->getMessage());
        }

        return null;
    }
}
