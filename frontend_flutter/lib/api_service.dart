import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;

class ApiService {
  // Use 10.0.2.2 for Android Emulator, or your local IP for physical devices
  static const String baseUrl = "http://10.0.2.2:8001";

  static Future<Map<String, dynamic>> uploadInvoice(File file) async {
    var request = http.MultipartRequest('POST', Uri.parse('$baseUrl/upload-invoice'));
    request.files.add(await http.MultipartFile.fromPath('file', file.path));
    
    var streamedResponse = await request.send();
    var response = await http.Response.fromStream(streamedResponse);
    
    if (response.statusCode == 200) {
      return json.decode(response.body);
    } else {
      throw Exception('Failed to upload invoice: ${response.body}');
    }
  }

  static Future<Map<String, dynamic>> getDashboard() async {
    final response = await http.get(Uri.parse('$baseUrl/dashboard'));
    if (response.statusCode == 200) {
      return json.decode(response.body);
    } else {
      throw Exception('Failed to load dashboard');
    }
  }

  static Future<String> askChat(String question, {String? invoiceId}) async {
    final response = await http.post(
      Uri.parse('$baseUrl/chat'),
      body: {
        'question': question,
        if (invoiceId != null) 'invoice_id': invoiceId,
      },
    );
    
    if (response.statusCode == 200) {
      return json.decode(response.body)['answer'];
    } else {
      throw Exception('Failed to get chat answer');
    }
  }
}
