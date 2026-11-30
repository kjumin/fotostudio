// S3 (Garage). Twee clients: één intern voor de server, één met het publieke
// adres om presigned URLs voor de browser te tekenen (Garage controleert de
// handtekening met de Host waarmee de browser binnenkomt).
import { DeleteObjectsCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { config } from './config.js';

function client(endpoint) {
	return new S3Client({
		endpoint,
		region: config.s3.region,
		forcePathStyle: true,
		credentials: { accessKeyId: config.s3.accessKeyId, secretAccessKey: config.s3.secretAccessKey },
		// Geen checksum-parameters in presigned URLs: niet alle S3-servers kennen ze.
		requestChecksumCalculation: 'WHEN_REQUIRED',
		responseChecksumValidation: 'WHEN_REQUIRED'
	});
}

let _intern, _publiek;
const intern = () => (_intern ??= client(config.s3.endpoint));
const publiek = () => (_publiek ??= client(config.s3.publicEndpoint));

const UUR = 3600;

export function uploadUrl(key, contentType = 'image/jpeg') {
	return getSignedUrl(publiek(), new PutObjectCommand({ Bucket: config.s3.bucket, Key: key, ContentType: contentType }), {
		expiresIn: 2 * UUR
	});
}

// Ondertekend op het begin van het uur: binnen dat uur steeds dezelfde URL, dus
// de browser kan de foto cachen (anders laadt elke verversing alles opnieuw).
export function downloadUrl(key) {
	if (!key) return null;
	const signingDate = new Date(Math.floor(Date.now() / (UUR * 1000)) * UUR * 1000);
	return getSignedUrl(publiek(), new GetObjectCommand({ Bucket: config.s3.bucket, Key: key }), {
		expiresIn: 7 * UUR,
		signingDate
	});
}

export async function verwijder(keys) {
	const objects = keys.filter(Boolean).map((Key) => ({ Key }));
	for (let i = 0; i < objects.length; i += 1000) {
		await intern().send(new DeleteObjectsCommand({ Bucket: config.s3.bucket, Delete: { Objects: objects.slice(i, i + 1000) } }));
	}
}
