package com.elderguard.familyapp.ui.faces

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.util.Base64
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material.icons.outlined.PersonAddAlt1
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.elderguard.familyapp.data.FacesRepository
import com.elderguard.familyapp.domain.FamilyFace
import com.elderguard.familyapp.ui.theme.Coral500
import com.elderguard.familyapp.ui.theme.Navy700
import com.elderguard.familyapp.ui.theme.Slate500
import com.elderguard.familyapp.ui.theme.Teal100
import com.elderguard.familyapp.ui.theme.Teal500
import kotlinx.coroutines.launch
import java.io.ByteArrayOutputStream
import kotlin.math.max
import kotlin.math.min

@Composable
fun FacesScreen(
    onBack: () -> Unit,
    onAddFace: () -> Unit,
    repository: FacesRepository = FacesRepository()
) {
    var reloadKey by remember { mutableIntStateOf(0) }
    val facesResult by produceState<Result<List<FamilyFace>>?>(null, reloadKey, repository) {
        value = runCatching { repository.listFaces() }
    }
    var deleteTarget by remember { mutableStateOf<FamilyFace?>(null) }
    val scope = rememberCoroutineScope()

    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) {
        GradientTopBar("可信人脸名单", onBack, action = onAddFace)
        when (val result = facesResult) {
            null -> Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = Teal500) }
            else -> {
                val faces = result.getOrNull()
                if (faces == null) {
                    EmptyOrError(result.exceptionOrNull()?.message ?: "名单加载失败", "重试") { reloadKey++ }
                } else if (faces.isEmpty()) {
                    EmptyOrError("还没有登记可信人脸", "上传第一张照片", onAddFace)
                } else {
                    LazyColumn(
                        contentPadding = PaddingValues(18.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        item { Text("已登记 ${faces.size} 人。名单仅用于降低房门口陌生人识别误报。", style = MaterialTheme.typography.bodyMedium, color = Slate500) }
                        items(faces, key = { it.id }) { face -> FaceRow(face) { deleteTarget = face } }
                    }
                }
            }
        }
    }

    deleteTarget?.let { face ->
        AlertDialog(
            onDismissRequest = { deleteTarget = null },
            title = { Text("删除可信人脸") },
            text = { Text("删除后，${face.name} 将重新被视为陌生来访对象。") },
            confirmButton = {
                TextButton(onClick = {
                    scope.launch {
                        runCatching { repository.deleteFace(face.id) }
                            .onSuccess { deleteTarget = null; reloadKey++ }
                    }
                }) { Text("删除", color = Coral500) }
            },
            dismissButton = { TextButton(onClick = { deleteTarget = null }) { Text("取消") } }
        )
    }
}

@Composable
fun AddFaceScreen(onBack: () -> Unit, repository: FacesRepository = FacesRepository()) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var name by remember { mutableStateOf("") }
    var relation by remember { mutableStateOf("") }
    var imageBytes by remember { mutableStateOf<ByteArray?>(null) }
    var uploading by remember { mutableStateOf(false) }
    var errorMessage by remember { mutableStateOf<String?>(null) }
    val picker = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        imageBytes = uri?.let { context.contentResolver.openInputStream(it)?.use { stream -> stream.readBytes() } }
        if (uri != null && imageBytes == null) errorMessage = "无法读取所选照片"
    }

    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) {
        GradientTopBar("添加可信人脸", onBack)
        LazyColumn(
            contentPadding = PaddingValues(18.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            item {
                val preview = imageBytes?.let(::decodeBitmap)
                Box(
                    Modifier.fillMaxWidth().height(220.dp).clip(RoundedCornerShape(16.dp)).background(Teal100),
                    contentAlignment = Alignment.Center
                ) {
                    if (preview != null) Image(preview.asImageBitmap(), "所选正脸照片", Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
                    else Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Icon(Icons.Outlined.PersonAddAlt1, null, Modifier.size(40.dp), tint = Navy700)
                        Text("上传光线充足、仅一人入镜的正脸照片", style = MaterialTheme.typography.bodyMedium)
                    }
                }
            }
            item { OutlinedButton(onClick = { picker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) }, Modifier.fillMaxWidth(), enabled = !uploading) { Text("从相册选择照片") } }
            item { OutlinedTextField(name, { name = it }, Modifier.fillMaxWidth(), label = { Text("姓名") }, placeholder = { Text("如：李明") }, singleLine = true, enabled = !uploading) }
            item { OutlinedTextField(relation, { relation = it }, Modifier.fillMaxWidth(), label = { Text("与老人的关系") }, placeholder = { Text("如：儿子、护工") }, singleLine = true, enabled = !uploading) }
            errorMessage?.let { message -> item { Text(message, style = MaterialTheme.typography.bodyMedium, color = Coral500) } }
            item {
                Button(
                    onClick = {
                        val photo = imageBytes
                        when {
                            photo == null -> errorMessage = "请先选择一张正脸照片"
                            name.trim().isEmpty() || relation.trim().isEmpty() -> errorMessage = "请填写姓名和关系"
                            else -> {
                                uploading = true
                                errorMessage = null
                                scope.launch {
                                    runCatching { repository.createFace(name.trim(), relation.trim(), compressToDataUrl(photo)) }
                                        .onSuccess { onBack() }
                                        .onFailure { errorMessage = it.message ?: "上传失败，请稍后重试" }
                                    uploading = false
                                }
                            }
                        }
                    },
                    modifier = Modifier.fillMaxWidth().height(48.dp),
                    enabled = !uploading,
                    colors = ButtonDefaults.buttonColors(containerColor = Navy700)
                ) { if (uploading) CircularProgressIndicator(Modifier.size(20.dp), color = Color.White, strokeWidth = 2.dp) else Text("上传并登记") }
            }
        }
    }
}

@Composable
private fun GradientTopBar(title: String, onBack: () -> Unit, action: (() -> Unit)? = null) {
    Row(
        Modifier.fillMaxWidth().background(Brush.linearGradient(listOf(Navy700, Teal500))).padding(horizontal = 8.dp, vertical = 14.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Outlined.ArrowBack, "返回", tint = Color.White) }
        Text(title, Modifier.weight(1f), style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold, color = Color.White)
        if (action != null) IconButton(onClick = action) { Icon(Icons.Outlined.PersonAddAlt1, "添加可信人脸", tint = Color.White) }
    }
}

@Composable
private fun FaceRow(face: FamilyFace, onDelete: () -> Unit) {
    Surface(shape = RoundedCornerShape(14.dp), color = MaterialTheme.colorScheme.surface, tonalElevation = 1.dp) {
        Row(Modifier.fillMaxWidth().padding(14.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Box(Modifier.size(44.dp).background(Teal100, CircleShape), contentAlignment = Alignment.Center) { Text(face.name.take(1), fontWeight = FontWeight.Bold, color = Navy700) }
            Column(Modifier.weight(1f)) { Text(face.name, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold); Text(face.relation, style = MaterialTheme.typography.bodySmall, color = Slate500) }
            IconButton(onClick = onDelete) { Icon(Icons.Outlined.Delete, "删除 ${face.name}", tint = Coral500) }
        }
    }
}

@Composable
private fun EmptyOrError(message: String, button: String, onClick: () -> Unit) {
    Column(Modifier.fillMaxSize().padding(32.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
        Text(message, style = MaterialTheme.typography.titleMedium, textAlign = TextAlign.Center)
        Spacer(Modifier.height(10.dp))
        Button(onClick = onClick) { Text(button) }
    }
}

private fun decodeBitmap(bytes: ByteArray): Bitmap? = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)

private fun compressToDataUrl(bytes: ByteArray): String {
    val source = decodeBitmap(bytes) ?: error("图片无法解码")
    val ratio = min(1f, 1024f / max(source.width, source.height))
    val scaled = if (ratio < 1f) Bitmap.createScaledBitmap(source, (source.width * ratio).toInt(), (source.height * ratio).toInt(), true) else source
    val output = ByteArrayOutputStream()
    scaled.compress(Bitmap.CompressFormat.JPEG, 85, output)
    if (scaled !== source) scaled.recycle()
    source.recycle()
    return "data:image/jpeg;base64," + Base64.encodeToString(output.toByteArray(), Base64.NO_WRAP)
}
