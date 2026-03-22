import 'dart:io';
import 'package:flutter/material.dart';
import 'package:file_picker/file_picker.dart';
import '../api_service.dart';
import 'package:flutter_spinkit/flutter_spinkit.dart';

class UploadScreen extends StatefulWidget {
  const UploadScreen({super.key});

  @override
  State<UploadScreen> createState() => _UploadScreenState();
}

class _UploadScreenState extends State<UploadScreen> {
  bool _isLoading = false;
  Map<String, dynamic>? _result;

  Future<void> _pickAndUpload() async {
    FilePickerResult? pickResult = await FilePicker.platform.pickFiles(
      type: FileType.custom,
      allowedExtensions: ['jpg', 'png', 'pdf'],
    );

    if (pickResult != null) {
      setState(() {
        _isLoading = true;
        _result = null;
      });

      try {
        final file = File(pickResult.files.single.path!);
        final response = await ApiService.uploadInvoice(file);
        setState(() => _result = response);
      } catch (e) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error: $e'), backgroundColor: Colors.red),
        );
      } finally {
        setState(() => _isLoading = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFF020617), Color(0xFF0F172A)],
        ),
      ),
      child: Scaffold(
        backgroundColor: Colors.transparent,
        appBar: AppBar(
          title: const Text('Invoice Scanner', style: TextStyle(fontWeight: FontWeight.bold)),
          backgroundColor: Colors.transparent,
          elevation: 0,
        ),
        body: SingleChildScrollView(
          padding: const EdgeInsets.all(20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _buildUploadCard(),
              if (_isLoading) _buildLoading(),
              if (_result != null) _buildResultView(),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildUploadCard() {
    return GestureDetector(
      onTap: _pickAndUpload,
      child: Container(
        padding: const EdgeInsets.all(40),
        decoration: BoxDecoration(
          color: const Color(0xFF1E293B).withOpacity(0.5),
          borderRadius: BorderRadius.circular(24),
          border: Border.all(color: const Color(0xFF6366F1).withOpacity(0.3)),
        ),
        child: const Column(
          children: [
            Icon(Icons.upload_file, size: 64, color: Color(0xFF6366F1)),
            SizedBox(height: 16),
            Text('Upload Invoice', style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold)),
            Text('Supports PDF, JPG, PNG', style: TextStyle(color: Colors.grey)),
          ],
        ),
      ),
    );
  }

  Widget _buildLoading() {
    return const Padding(
      padding: EdgeInsets.symmetric(vertical: 40),
      child: Center(
        child: Column(
          children: [
            SpinKitWave(color: Color(0xFF6366F1), size: 40),
            SizedBox(height: 16),
            Text('AI Processing...', style: TextStyle(color: Color(0xFF6366F1))),
          ],
        ),
      ),
    );
  }

  Widget _buildResultView() {
    final data = _result!['structured_data'];
    final fraud = _result!['fraud_report'];
    final alerts = _result!['alerts'];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const SizedBox(height: 32),
        _buildFraudHeader(fraud),
        const SizedBox(height: 24),
        if (alerts['to_owner'] != null)
          _buildAlert(alerts['to_owner'], Colors.orangeAccent),
        const SizedBox(height: 24),
        _buildSectionTitle('Supplier Details'),
        _buildDataCard({
          'Name': data['supplier']['name'],
          'GSTIN': data['supplier']['gstin'],
          'Phone': data['supplier']['phone'],
        }),
        const SizedBox(height: 24),
        _buildSectionTitle('Invoice Info'),
        _buildDataCard({
          'Number': data['invoice']['invoice_number'],
          'Date': data['invoice']['invoice_date'],
          'Total': data['totals']['grand_total'],
        }),
      ],
    );
  }

  Widget _buildFraudHeader(Map<String, dynamic> fraud) {
    int score = fraud['fraud_risk_score'];
    Color statusColor = score < 30 ? Colors.greenAccent : (score < 70 ? Colors.orangeAccent : Colors.redAccent);
    
    return Container(
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(
        color: statusColor.withOpacity(0.1),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: statusColor.withOpacity(0.3)),
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('Fraud Risk Score', style: TextStyle(fontSize: 16)),
              Text('$score%', style: TextStyle(fontSize: 32, fontWeight: FontWeight.bold, color: statusColor)),
            ],
          ),
          Icon(score < 70 ? Icons.verified_user : Icons.warning_amber, size: 48, color: statusColor),
        ],
      ),
    );
  }

  Widget _buildAlert(String text, Color color) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: color.withOpacity(0.1),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: color.withOpacity(0.5)),
      ),
      child: Row(
        children: [
          Icon(Icons.notification_important, color: color),
          const SizedBox(width: 12),
          Expanded(child: Text(text, style: const TextStyle(fontWeight: FontWeight.w500))),
        ],
      ),
    );
  }

  Widget _buildSectionTitle(String title) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Text(title, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: Color(0xFF6366F1))),
    );
  }

  Widget _buildDataCard(Map<String, dynamic> items) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: const Color(0xFF1E293B).withOpacity(0.3),
        borderRadius: BorderRadius.circular(20),
      ),
      child: Column(
        children: items.entries.map((e) => Padding(
          padding: const EdgeInsets.symmetric(vertical: 8),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(e.key, style: const TextStyle(color: Colors.grey)),
              Text(e.value.toString(), style: const TextStyle(fontWeight: FontWeight.bold)),
            ],
          ),
        )).toList(),
      ),
    );
  }
}
 Israili code
