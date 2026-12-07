import { SelectedImage } from "../types/image.types";
import { Platform } from "react-native";

const CLOUDINARY_CLOUD_NAME = "dcanz9on6";
const CLOUDINARY_UPLOAD_PRESET = "gym_app_preset";

type CloudinaryUploadResponse = {
  secure_url?: string;
  format?: string;
  error?: { message?: string };
};

export const imageUploadServices = {
  uploadImage: async (image: SelectedImage & { file?: Blob }): Promise<string> => {
    const formData = new FormData();
    if (Platform.OS === "web") {
      // The { uri, name, type } React Native FormData shape is native-only.
      // On web it becomes the literal string "[object Object]", which
      // Cloudinary rejects as an unsupported source URL.
      const file = image.file ?? await fetch(image.uri).then((response) => response.blob());
      formData.append("file", file, image.name);
    } else {
      formData.append("file", {
        uri: image.uri,
        name: image.name,
        type: image.type,
      } as any);
    }
    formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);

    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
      { method: "POST", body: formData },
    );
    const result = (await response.json()) as CloudinaryUploadResponse;
    if (!response.ok) {
      throw new Error(result.error?.message || "Image upload failed.");
    }
    if (!result.secure_url) {
      throw new Error("The image service did not return an image URL.");
    }

    // HEIC/HEIF uploads are accepted by Cloudinary, but not every feed client
    // can render the original format. Store a Cloudinary JPEG delivery URL.
    const uploadedFormat = result.format?.toLowerCase();
    const isHeif = uploadedFormat === "heic" || uploadedFormat === "heif";
    if (isHeif) {
      const jpegUrl = result.secure_url
        .replace("/image/upload/", "/image/upload/f_jpg/")
        .replace(/\.(?:heic|heif)(?=\?|$)/i, ".jpg");
      if (jpegUrl === result.secure_url) {
        throw new Error("The image was uploaded, but its format could not be prepared for the community feed.");
      }
      return jpegUrl;
    }

    return result.secure_url;
  },
};
