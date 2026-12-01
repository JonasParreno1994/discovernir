<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Validation\ValidationException;

class PageImage
{
    public static function encode(UploadedFile $file, string $field): string
    {
        if (! extension_loaded('gd')) {
            throw ValidationException::withMessages([$field => 'Image processing requires the PHP GD extension.']);
        }

        try {
            $image = imagecreatefromstring($file->getContent());
        } catch (\ErrorException|\ValueError) {
            $image = false;
        }

        if ($image === false) {
            throw ValidationException::withMessages([$field => 'The image could not be decoded.']);
        }

        $preserveTransparency = in_array($field, ['logo', 'header_image', 'footer_logo'], true);
        if ($preserveTransparency) {
            imagealphablending($image, false);
            imagesavealpha($image, true);
        }

        ob_start();
        try {
            $saved = $preserveTransparency ? imagepng($image) : imagejpeg($image, null, 85);
            $bytes = ob_get_contents();
        } finally {
            ob_end_clean();
        }

        if (! $saved || ! $bytes) {
            throw ValidationException::withMessages([$field => 'The image could not be saved.']);
        }

        return base64_encode($bytes);
    }
}
