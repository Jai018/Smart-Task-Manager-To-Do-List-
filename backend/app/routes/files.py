"""File serving routes (download attachments from GridFS)."""
from flask import Blueprint, send_file, current_app
from bson import ObjectId
import gridfs
import io

from app.extensions import mongo
from app.middleware.jwt_required import jwt_required_custom
from app.utils.helpers import success_response, error_response, is_valid_object_id

files_bp = Blueprint('files', __name__)


@files_bp.route('/<file_id>', methods=['GET'])
@jwt_required_custom
def download_file(current_user, file_id):
    """Download a file from GridFS."""
    if not is_valid_object_id(file_id):
        return error_response("Invalid file ID", 400)

    fs = gridfs.GridFS(mongo.db)
    try:
        grid_file = fs.get(ObjectId(file_id))
        file_data = io.BytesIO(grid_file.read())
        return send_file(
            file_data,
            mimetype=grid_file.content_type or 'application/octet-stream',
            as_attachment=True,
            download_name=grid_file.filename
        )
    except gridfs.errors.NoFile:
        return error_response("File not found", 404)
    except Exception as e:
        current_app.logger.error(f"File download error: {e}")
        return error_response("Failed to retrieve file", 500)
