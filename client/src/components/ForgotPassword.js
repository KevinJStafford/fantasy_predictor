import React, { useState } from 'react'
import { TextField, Button, Box, Typography, Alert, Stack } from '@mui/material'
import { useFormik } from 'formik'
import * as yup from 'yup'
import { apiUrl } from '../utils/api'
import AuthShell, { AuthLink } from './AuthShell'

const validationSchema = yup.object({
    email: yup.string().email('Invalid email').required('Email is required'),
})

function ForgotPassword() {
    const [submitted, setSubmitted] = useState(false)
    const [emailSent, setEmailSent] = useState(false)
    const [error, setError] = useState(null)
    const [submitting, setSubmitting] = useState(false)

    const formik = useFormik({
        initialValues: { email: '' },
        validationSchema,
        onSubmit: (values) => {
            setError(null)
            setSubmitting(true)
            const frontendUrl = window.location.origin
            fetch(apiUrl('/api/v1/forgot-password'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    email: values.email.trim(),
                    frontend_url: frontendUrl,
                }),
            })
                .then((res) => res.json())
                .then((data) => {
                    setSubmitted(true)
                    if (data.email_sent !== undefined) setEmailSent(!!data.email_sent)
                    if (data.error) setError(data.error)
                })
                .catch(() => setError('Something went wrong. Please try again.'))
                .finally(() => setSubmitting(false))
        },
    })

    return (
        <AuthShell
            title="Forgot password"
            subtitle="Enter your email and we’ll send a reset link."
            footer={<AuthLink to="/login">Back to sign in</AuthLink>}
        >
            {!submitted ? (
                <Box component="form" onSubmit={formik.handleSubmit}>
                    <Stack spacing={2}>
                        <TextField
                            fullWidth
                            id="email"
                            name="email"
                            label="Email"
                            type="email"
                            autoComplete="email"
                            value={formik.values.email}
                            onChange={formik.handleChange}
                            onBlur={formik.handleBlur}
                            error={formik.touched.email && !!formik.errors.email}
                            helperText={formik.touched.email && formik.errors.email}
                            required
                        />
                        {error && <Alert severity="error">{error}</Alert>}
                        <Button
                            fullWidth
                            size="large"
                            type="submit"
                            variant="contained"
                            color="primary"
                            disabled={submitting}
                        >
                            {submitting ? 'Sending…' : 'Send reset link'}
                        </Button>
                    </Stack>
                </Box>
            ) : (
                <Box>
                    {error ? (
                        <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>
                    ) : (
                        <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.6 }}>
                            {emailSent
                                ? 'If an account exists with that email, we’ve sent a reset link. Check your inbox and spam folder.'
                                : 'If an account exists with that email, we’ve sent a reset link.'}
                        </Typography>
                    )}
                </Box>
            )}
        </AuthShell>
    )
}

export default ForgotPassword
