$ErrorActionPreference = 'Stop'

$docxIn  = 'C:\villa-revolution\deliverables\ProgressReport.docx'
$pdfDoc  = 'C:\villa-revolution\deliverables\ProgressReport.pdf'
$pptxIn  = 'C:\villa-revolution\deliverables\Slides.pptx'
$pdfPpt  = 'C:\villa-revolution\deliverables\Slides.pdf'

Write-Host "Converting ProgressReport.docx -> ProgressReport.pdf via Word COM..."
$word = New-Object -ComObject Word.Application
$word.Visible = $false
try {
    $doc = $word.Documents.Open($docxIn, $false, $true)
    $doc.SaveAs([ref]$pdfDoc, [ref]17) # 17 = wdFormatPDF
    $doc.Close($false)
} finally {
    $word.Quit()
}

Write-Host "Converting Slides.pptx -> Slides.pdf via PowerPoint COM..."
$ppt = New-Object -ComObject PowerPoint.Application
try {
    $pres = $ppt.Presentations.Open($pptxIn, $true, $false, $false)
    $pres.SaveAs($pdfPpt, 32) # 32 = ppSaveAsPDF
    $pres.Close()
} finally {
    $ppt.Quit()
}

Write-Host ("PDF_REPORT_BYTES=" + (Get-Item $pdfDoc).Length)
Write-Host ("PDF_SLIDES_BYTES=" + (Get-Item $pdfPpt).Length)
