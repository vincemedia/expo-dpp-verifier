package tech.passcheck.labels

import android.net.Uri
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File

class LabelReaderModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("LabelReader")

    AsyncFunction("lines") { path: String, promise: Promise ->
      val context = requireNotNull(appContext.reactContext)
      val uri = Uri.parse(path)
      require(uri.scheme == "file" && File(requireNotNull(uri.path)).canonicalPath
        .startsWith(context.cacheDir.canonicalPath + File.separator))
      val image = InputImage.fromFilePath(context, uri)
      val reader = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
      reader.process(image).addOnCompleteListener { task ->
        reader.close()
        if (task.isSuccessful) {
          promise.resolve(task.result.textBlocks.flatMap { it.lines }.take(100).map { it.text })
        } else {
          promise.reject("E_LABEL", "Unable to read label", task.exception)
        }
      }
    }
  }
}
